type Mail = {
  subject: string
  heading: string
  intro: string
  details: [string, string][]
  note?: string
  links?: { label: string; url: URL }[]
}

function escape(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return value.replace(/[&<>"']/g, character => entities[character])
}

export function jubileeEmail({ subject, heading, intro, details, note, links = [] }: Mail) {
  const text = [heading, intro, ...details.map(([label, value]) => label + ': ' + value),
    note, ...links.map(({ label, url }) => label + ': ' + url.href), 'রজতজয়ন্তী উদযাপন কমিটি'].filter(Boolean).join('\n\n')
  const html = `<!doctype html><html lang="bn"><meta charset="utf-8">
    <body style="margin:0;background:#f5eff5;color:#2c222c;font:16px/1.55 Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e5d6e4;border-radius:16px;overflow:hidden;text-align:left">
      <tr><td style="padding:22px 24px;background:#421d3d;color:#fff;border-bottom:4px solid #d9b889">
        <p style="margin:0;color:#f3deee">চর ফকিরা উচ্চ বিদ্যালয় · রজতজয়ন্তী ২০২৭</p>
        <h1 style="margin:5px 0 0;font-size:24px;color:#fff">${escape(heading)}</h1>
      </td></tr>
      <tr><td style="padding:20px 24px">
        <p style="margin:0 0 14px">${escape(intro)}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f0f7;border-radius:8px">
          ${details.map(([label, value]) => `<tr><td style="padding:7px 12px">
            <div style="font-size:13px;color:#63435f">${escape(label)}</div><strong style="overflow-wrap:anywhere">${escape(value)}</strong>
          </td></tr>`).join('')}
        </table>
        ${note ? `<p style="margin:16px 0 0">${escape(note)}</p>` : ''}
        ${links.map(({ label, url }) => `<p style="margin:14px 0 0"><a href="${escape(url.href)}"
          style="display:inline-block;padding:9px 14px;border-radius:6px;background:#16513c;color:#fff;text-decoration:none;font-weight:bold">${escape(label)}</a></p>`).join('')}
      </td></tr>
      <tr><td style="padding:12px 24px;background:#f6f0f6;color:#63435f">রজতজয়ন্তী উদযাপন কমিটি</td></tr>
    </table></td></tr></table></body></html>`
  return { subject, html, text }
}
