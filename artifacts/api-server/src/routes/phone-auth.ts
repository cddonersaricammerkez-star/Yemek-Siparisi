import { Router } from "express";
import { db } from "@workspace/db";
import { phoneVerificationsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/*
 * GERÇEK SMS GÖNDERİMİ İÇİN:
 * Netgsm, iletimerkezi.com veya Twilio gibi bir servis entegre edin.
 * Aşağıdaki fonksiyonu o servisin API'sine göre doldurun.
 * Örnek: Netgsm için POST https://api.netgsm.com.tr/sms/send/get
 */
async function sendSms(phone: string, code: string): Promise<void> {
  const formattedPhone = phone.startsWith("0") ? "9" + phone : "90" + phone.replace(/^0/, "");
  logger.info({ phone: formattedPhone, code }, "SMS OTP (entegrasyon için bu logu kullanın)");

  // Gerçek SMS entegrasyonu örneği (Netgsm):
  // await fetch(`https://api.netgsm.com.tr/sms/send/get?usercode=USER&password=PASS&gsmno=${formattedPhone}&message=ÇD Döner doğrulama kodunuz: ${code}&msgheader=CDONER`)
}

router.post("/auth/send-otp", async (req, res) => {
  const { phone } = req.body as { phone?: string };
  if (!phone || phone.replace(/\D/g, "").length < 10) {
    return res.status(400).json({ error: "Geçersiz telefon numarası" });
  }
  const cleaned = phone.replace(/\D/g, "");

  const existing = await db
    .select()
    .from(phoneVerificationsTable)
    .where(eq(phoneVerificationsTable.phone, cleaned))
    .limit(1);

  if (existing[0]?.verified) {
    return res.json({ alreadyVerified: true });
  }

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await db
    .insert(phoneVerificationsTable)
    .values({ phone: cleaned, code, expiresAt, verified: false })
    .onConflictDoUpdate({
      target: phoneVerificationsTable.phone,
      set: { code, expiresAt, verified: false },
    });

  await sendSms(cleaned, code);

  return res.json({ sent: true });
});

router.post("/auth/verify-otp", async (req, res) => {
  const { phone, code } = req.body as { phone?: string; code?: string };
  if (!phone || !code) {
    return res.status(400).json({ error: "Telefon ve kod gerekli" });
  }
  const cleaned = phone.replace(/\D/g, "");

  const record = await db
    .select()
    .from(phoneVerificationsTable)
    .where(eq(phoneVerificationsTable.phone, cleaned))
    .limit(1);

  if (!record[0]) {
    return res.status(400).json({ error: "Önce OTP göndermeniz gerekiyor" });
  }

  if (record[0].verified) {
    return res.json({ verified: true });
  }

  if (new Date() > record[0].expiresAt) {
    return res.status(400).json({ error: "Doğrulama kodu süresi dolmuş. Yeni kod isteyin." });
  }

  if (record[0].code !== code.trim()) {
    return res.status(400).json({ error: "Yanlış doğrulama kodu" });
  }

  await db
    .update(phoneVerificationsTable)
    .set({ verified: true })
    .where(eq(phoneVerificationsTable.phone, cleaned));

  return res.json({ verified: true });
});

router.get("/auth/check-phone", async (req, res) => {
  const phone = String(req.query.phone ?? "").replace(/\D/g, "");
  if (!phone || phone.length < 10) {
    return res.status(400).json({ error: "Geçersiz telefon" });
  }

  const record = await db
    .select({ verified: phoneVerificationsTable.verified })
    .from(phoneVerificationsTable)
    .where(eq(phoneVerificationsTable.phone, phone))
    .limit(1);

  return res.json({ verified: !!record[0]?.verified });
});

export default router;
