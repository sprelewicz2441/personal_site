import { EmailMessage } from 'cloudflare:email';

// Emails Scott when a visitor starts (or resumes after a reply) a chat thread.
export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
    const { name, email, text } = await req.json();
    const line = s => String(s || '').replace(/[\r\n]+/g, ' ').slice(0, 200);
    const subject = `New message from ${line(name)}`;
    const subjectEnc = '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(subject))) + '?=';
    const body = `${line(name)} <${line(email)}> wrote:\r\n\r\n` +
      String(text || '').slice(0, 2000).replace(/\r?\n/g, '\r\n') +
      `\r\n\r\nReply in your inbox: https://scottprelewicz.com/admin/\r\n`;
    const raw = [
      `From: Site chat <${env.FROM}>`,
      `To: ${env.TO}`,
      `Subject: ${subjectEnc}`,
      `Reply-To: ${line(email)}`,
      `Message-ID: <${crypto.randomUUID()}@scottprelewicz.com>`,
      `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      body
    ].join('\r\n');
    await env.EMAIL.send(new EmailMessage(env.FROM, env.TO, raw));
    return new Response('ok');
  }
};
