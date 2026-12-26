import { useState } from 'react'
import './paymentMethods.css'

export type PaymentMethod = {
  code: string
  label_bn: string
  public_payment_destination: string
  instructions_bn: string
}

const names: Record<string, string> = {
  bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank transfer',
}
const numberLabels = new Set(['নম্বর', 'অ্যাকাউন্ট নম্বর', 'রাউটিং নম্বর'])

function CopyIcon() {
  return <span className="payment-copy-icon" aria-hidden="true" />
}

function PaymentDetails({ method }: { method: PaymentMethod }) {
  const [feedback, setFeedback] = useState('')
  const destination = method.public_payment_destination
  const details = destination.split(/\r?\n/).filter(line => line.trim()).map(line => {
    const separator = line.indexOf(':')
    return separator < 0 ? { label: '', value: line.trim() }
      : { label: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() }
  })

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback(`${label} কপি হয়েছে।`)
    } catch {
      setFeedback('কপি করা যায়নি। তথ্যটি নির্বাচন করে কপি করুন।')
    }
  }

  return <section className="payment-details" data-method={method.code} aria-labelledby="payment-details-heading">
    <h3 id="payment-details-heading">{method.label_bn} পেমেন্টের তথ্য</h3>
    <div className="payment-destination">
      {details.map(({ label, value }, index) => numberLabels.has(label) && value ?
        <div className="payment-number" key={index}>
          <span>{label === 'নম্বর' ? 'পেমেন্ট নম্বর' : label}</span>
          <button type="button" onClick={() => void copy(value, label)} aria-label={`${label} কপি করুন: ${value}`}>
            <bdi dir="ltr">{value}</bdi><CopyIcon />
          </button>
        </div> : <p className="payment-destination-line" key={index}>
          {label && <strong>{label}: </strong>}<bdi>{value}</bdi>
        </p>)}
    </div>
    {method.instructions_bn && <p className="payment-instructions">{method.instructions_bn}</p>}
    {destination && <button type="button" className="payment-copy-all" onClick={() => void copy(destination, 'পেমেন্টের তথ্য')}>
      <CopyIcon /> সব তথ্য কপি করুন
    </button>}
    <p className="payment-copy-feedback" role="status">{feedback}</p>
  </section>
}

export function PaymentMethods({ methods, selected, onSelect }: {
  methods: PaymentMethod[]; selected: string; onSelect: (code: string) => void
}) {
  const method = methods.find(item => item.code === selected)
  return <>
    <fieldset className="payment-methods">
      <legend>পেমেন্ট মাধ্যম বেছে নিন <span className="required-mark" aria-hidden="true">*</span></legend>
      <div className="payment-method-grid">
        {methods.map(item => <label className="payment-method" data-method={item.code} key={item.code}>
          <input type="radio" name="payment-method" value={item.code} required
            checked={selected === item.code} onChange={() => onSelect(item.code)} />
          <span>{names[item.code] ?? item.label_bn}</span>
        </label>)}
      </div>
    </fieldset>
    {method && <PaymentDetails key={method.code} method={method} />}
  </>
}
