import nodemailer from "nodemailer";

// E-mails to the TAXIYA administrators (TAXIYA_ADMIN_EMAILS) through the IONOS mailbox.
// Needs SMTP_PASSWORD in the server environment; SMTP_USER defaults to info@taxiya.es.
// Never throws: a mail problem must not break the driver's upload.

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

export async function notifyAdmins(subject: string, lines: string[], link?: { href: string; label: string }): Promise<true | string> {
  try {
    const password = process.env.SMTP_PASSWORD;
    const user = process.env.SMTP_USER || "info@taxiya.es";
    const to = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((e) => e.trim()).filter(Boolean);
    if (!password) return "SMTP_PASSWORD is not set";
    if (to.length === 0) return "TAXIYA_ADMIN_EMAILS is not set";
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.ionos.es",
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: { user, pass: password },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px">
<div style="background:#AA151B;color:#F1BF00;padding:14px 18px;font-weight:900;font-size:20px;font-style:italic">TAXIYA</div>
<div style="padding:18px;border:1px solid #eee">${lines.map((l) => `<p style="margin:6px 0;font-size:15px;color:#28191A">${esc(l)}</p>`).join("")}
${link ? `<p style="margin-top:18px"><a href="${esc(link.href)}" style="background:#AA151B;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">${esc(link.label)}</a></p>` : ""}
</div></div>`;
    const send = transport.sendMail({
      from: `"TAXIYA" <${user}>`,
      to: to.join(","),
      subject,
      text: lines.join("\n") + (link ? "\n\n" + link.label + ": " + link.href : ""),
      html,
    });
    await Promise.race([send, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 12000))]);
    return true;
  } catch (error) {
    return error instanceof Error ? error.message : "unknown error";
  }
}
