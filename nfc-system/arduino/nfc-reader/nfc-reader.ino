// Vitalis bracelet reader: Arduino Uno + RC522 (RFID-RC522 / HW-126)
//
// Reads the 8-digit resident number from a tag and sends it to the memory
// screen over USB serial (115200 baud), one line per event:
//
//   READY v=0x92          reader found at startup (MISSING if not wired)
//   RESIDENT:12345678     a tag with a resident number was scanned
//   UNKNOWN:04A1B2C3      a tag without a number (its UID)
//   WRITTEN:12345678      a tag was written (see below)
//   ERROR:<reason>
//
// Writing a tag: send "WRITE:12345678" over serial, then hold a tag on the
// reader. Works with the white card / blue key fob from RC522 kits (MIFARE
// Classic) and with NTAG213/215/216 stickers (written as an NFC Text record,
// so phones can read it too). Send "CANCEL" to stop waiting.
//
// Wiring (RC522 → Uno):  SDA→10  SCK→13  MOSI→11  MISO→12  RST→9
//                        GND→GND  3.3V→3.3V (NOT 5V)  IRQ not connected

#include <SPI.h>
#include <MFRC522.h>

const byte PIN_SS = 10;
const byte PIN_RST = 9;
const unsigned long SAME_TAG_COOLDOWN_MS = 3000;

MFRC522 rfid(PIN_SS, PIN_RST);

char pendingWrite[9] = "";        // number waiting to be written, "" if none
char lineBuf[32];
byte lineLen = 0;
String lastUid;
unsigned long lastUidAt = 0;

// ------------------------------------------------------------------ helpers

String uidHex() {
  String s;
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) s += '0';
    s += String(rfid.uid.uidByte[i], HEX);
  }
  s.toUpperCase();
  return s;
}

// Finds a run of exactly 8 ASCII digits. Returns true and fills out[9].
bool findResident(const byte* data, int len, char* out) {
  int run = 0;
  for (int i = 0; i <= len; i++) {
    bool digit = i < len && data[i] >= '0' && data[i] <= '9';
    if (digit) { run++; continue; }
    if (run == 8) {
      memcpy(out, data + i - 8, 8);
      out[8] = '\0';
      return true;
    }
    run = 0;
  }
  return false;
}

bool isClassic(MFRC522::PICC_Type t) {
  return t == MFRC522::PICC_TYPE_MIFARE_MINI || t == MFRC522::PICC_TYPE_MIFARE_1K ||
         t == MFRC522::PICC_TYPE_MIFARE_4K;
}

// ------------------------------------------------------------------ MIFARE Classic

// Sector 1 (blocks 4-6). Tries the factory key, then the NFC Forum key used
// when a phone formats a Classic card for NDEF.
bool readClassic(byte* out, int& len) {
  const byte keys[][6] = {
    {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF},
    {0xD3, 0xF7, 0xD3, 0xF7, 0xD3, 0xF7},
  };
  for (byte k = 0; k < 2; k++) {
    MFRC522::MIFARE_Key key;
    memcpy(key.keyByte, keys[k], 6);
    if (rfid.PCD_Authenticate(MFRC522::PICC_CMD_MF_AUTH_KEY_A, 4, &key, &rfid.uid) != MFRC522::STATUS_OK) {
      // A failed auth halts the card; wake it up again for the next key.
      rfid.PCD_StopCrypto1();
      byte atqa[2]; byte atqaLen = 2;
      rfid.PICC_WakeupA(atqa, &atqaLen);
      rfid.PICC_ReadCardSerial();
      continue;
    }
    len = 0;
    for (byte block = 4; block <= 6; block++) {
      byte buf[18]; byte size = sizeof(buf);
      if (rfid.MIFARE_Read(block, buf, &size) != MFRC522::STATUS_OK) break;
      memcpy(out + len, buf, 16);
      len += 16;
    }
    rfid.PCD_StopCrypto1();
    return len > 0;
  }
  return false;
}

bool writeClassic(const char* number) {
  MFRC522::MIFARE_Key key;
  for (byte i = 0; i < 6; i++) key.keyByte[i] = 0xFF;
  if (rfid.PCD_Authenticate(MFRC522::PICC_CMD_MF_AUTH_KEY_A, 4, &key, &rfid.uid) != MFRC522::STATUS_OK) {
    rfid.PCD_StopCrypto1();
    return false;
  }
  byte block[16];
  memcpy(block, "VITALIS ", 8);
  memcpy(block + 8, number, 8);
  bool ok = rfid.MIFARE_Write(4, block, 16) == MFRC522::STATUS_OK;
  rfid.PCD_StopCrypto1();
  return ok;
}

// ------------------------------------------------------------------ NTAG / Ultralight

// Reads user memory from page 4 (16 bytes per read), stopping at the NDEF terminator.
bool readUltralight(byte* out, int& len, int maxLen) {
  len = 0;
  for (byte page = 4; len + 16 <= maxLen; page += 4) {
    byte buf[18]; byte size = sizeof(buf);
    if (rfid.MIFARE_Read(page, buf, &size) != MFRC522::STATUS_OK) break;
    memcpy(out + len, buf, 16);
    len += 16;
    if (memchr(buf, 0xFE, 16)) break; // NDEF terminator TLV
  }
  return len > 0;
}

// Writes an NDEF message with one Text record ("en", the number).
bool writeUltralight(const char* number) {
  byte data[20] = {
    0x03, 0x0F,                   // NDEF TLV, 15 bytes
    0xD1, 0x01, 0x0B, 'T',        // well-known record, type "T", 11-byte payload
    0x02, 'e', 'n',               // UTF-8, language "en"
  };
  memcpy(data + 9, number, 8);
  data[17] = 0xFE;                // terminator TLV
  for (byte i = 0; i < 5; i++) {
    if (rfid.MIFARE_Ultralight_Write(4 + i, data + i * 4, 4) != MFRC522::STATUS_OK) return false;
  }
  return true;
}

// ------------------------------------------------------------------ main

void handleLine(char* line) {
  if (strncmp(line, "WRITE:", 6) == 0) {
    char* num = line + 6;
    bool valid = strlen(num) == 8;
    for (byte i = 0; valid && i < 8; i++) valid = num[i] >= '0' && num[i] <= '9';
    if (!valid) { Serial.println(F("ERROR:write needs exactly 8 digits")); return; }
    strcpy(pendingWrite, num);
    Serial.print(F("WAITING:hold a tag on the reader to write ")); Serial.println(pendingWrite);
  } else if (strcmp(line, "CANCEL") == 0) {
    pendingWrite[0] = '\0';
    Serial.println(F("CANCELLED"));
  } else if (strcmp(line, "PING") == 0) {
    Serial.println(F("PONG"));
  }
}

void readSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (lineLen) { lineBuf[lineLen] = '\0'; handleLine(lineBuf); lineLen = 0; }
    } else if (lineLen < sizeof(lineBuf) - 1) {
      lineBuf[lineLen++] = c;
    }
  }
}

void setup() {
  Serial.begin(115200);
  SPI.begin();
  rfid.PCD_Init();
  delay(50);
  byte v = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  if (v == 0x00 || v == 0xFF) {
    Serial.println(F("MISSING:RC522 not responding, check the wiring"));
  } else {
    Serial.print(F("READY v=0x")); Serial.println(v, HEX);
  }
}

void loop() {
  readSerial();
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  String uid = uidHex();
  MFRC522::PICC_Type type = rfid.PICC_GetType(rfid.uid.sak);

  if (pendingWrite[0]) {
    bool ok = isClassic(type) ? writeClassic(pendingWrite)
            : type == MFRC522::PICC_TYPE_MIFARE_UL ? writeUltralight(pendingWrite)
            : false;
    if (ok) { Serial.print(F("WRITTEN:")); Serial.println(pendingWrite); pendingWrite[0] = '\0'; }
    else Serial.println(F("ERROR:could not write this tag, try another"));
    lastUid = uid; lastUidAt = millis(); // don't immediately read it back as a scan
  } else if (uid != lastUid || millis() - lastUidAt > SAME_TAG_COOLDOWN_MS) {
    byte data[144];
    int len = 0;
    bool read = isClassic(type) ? readClassic(data, len)
              : type == MFRC522::PICC_TYPE_MIFARE_UL ? readUltralight(data, len, sizeof(data))
              : false;
    char number[9];
    if (read && findResident(data, len, number)) {
      Serial.print(F("RESIDENT:")); Serial.println(number);
    } else {
      Serial.print(F("UNKNOWN:")); Serial.println(uid);
    }
    lastUid = uid; lastUidAt = millis();
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}
