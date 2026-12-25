export function asciiDigits(value: string) {
  return value.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
}
