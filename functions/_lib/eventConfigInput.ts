const categories = ['alumni','student','teacher','former_teacher','guest','other']
const methods = ['bkash','nagad','rocket','bank']
const sizes = ['S','M','L','XL','XXL','XXXL']
const destinationKeys = ['number','account_name','account_type','bank_name','account_number','branch','routing_number'] as const

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}
function minor(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10_000_000
}

function validTime(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value && value >= '1900' && value < '2201')
}

export function validateEventConfig(data: unknown) {
  if (!record(data) || typeof data.version !== 'number' || !Number.isInteger(data.version)
    || data.version < 0 || data.version > 2147483647
    || !record(data.values) || typeof data.values.active !== 'boolean') return null
  const { section, version, values } = data
  const { active } = values
  if (section === 'event') {
    const time = values.event_at
    const deadline = values.registration_closes_at
    const opensAt = values.registration_opens_at
    if (!validTime(time) || (deadline !== undefined && !validTime(deadline)) || (opensAt !== undefined && !validTime(opensAt))) return null
    return { section, version, values: { active, event_at: time, registration_closes_at: deadline, registration_opens_at: opensAt } }
  }
  if (section === 'pricing') {
    const { category, registration_fee_minor, guest_fee_minor, shirt_fee_minor, available_sizes } = values
    if (typeof category !== 'string' || !categories.includes(category) || !minor(registration_fee_minor)
      || !minor(guest_fee_minor) || !minor(shirt_fee_minor) || !Array.isArray(available_sizes)
      || available_sizes.length > sizes.length || !available_sizes.every(size => typeof size === 'string' && sizes.includes(size))) return null
    return { section, version, values: { active, category, registration_fee_minor, guest_fee_minor, shirt_fee_minor,
      available_sizes: [...new Set(available_sizes)] } }
  }
  if (section === 'method') {
    const { code, instructions_bn, destination } = values
    if (typeof code !== 'string' || !methods.includes(code) || typeof instructions_bn !== 'string' || instructions_bn.length > 2000
      || !record(destination)) return null
    const approved: Record<string, string> = {}
    const allowed: readonly string[] = code === 'bank' ? destinationKeys.filter(key => key !== 'number') : ['number','account_name','account_type']
    for (const key of allowed) {
      const value = destination[key] ?? ''
      if (typeof value !== 'string' || value.length > 160 || /[\r\n]/.test(value)) return null
      approved[key] = value.trim()
    }
    if (active && (code === 'bank' ? !approved.bank_name || !approved.account_number : !approved.number)) return null
    return { section, version, values: { active, code, instructions_bn: instructions_bn.trim(), destination: approved } }
  }
  if (section === 'contribution') {
    const { id, label_bn, fixed_amount_minor } = values
    if ((id !== null && (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0))
      || typeof label_bn !== 'string' || !label_bn.trim() || label_bn.length > 120
      || (fixed_amount_minor !== null && (!minor(fixed_amount_minor) || fixed_amount_minor === 0))) return null
    return { section, version, values: { active, id, label_bn: label_bn.trim(), fixed_amount_minor } }
  }
  return null
}
