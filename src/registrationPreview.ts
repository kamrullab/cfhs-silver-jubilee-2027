const sizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']

export const registrationPreview = {
  open: true as const,
  batches: [{ id: 1, passing_year: 2002 }, { id: 2, passing_year: 2015 }, { id: 3, passing_year: 2025 }],
  pricing: ['alumni', 'student', 'teacher', 'former_teacher', 'guest', 'other'].map(category => ({
    category, registration_fee_minor: 50_000, guest_fee_minor: 30_000,
    shirt_fee_minor: 15_000, available_sizes: sizes,
  })),
  paymentMethods: [
    ['bkash', 'বিকাশ', 'নমুনা বিকাশ নম্বর: 01000000001'],
    ['nagad', 'নগদ', 'নমুনা নগদ নম্বর: 01000000002'],
    ['rocket', 'রকেট', 'নমুনা রকেট নম্বর: 01000000003'],
    ['bank', 'ব্যাংক ট্রান্সফার', 'নমুনা ব্যাংক\nঅ্যাকাউন্টের নাম: CFHS Jubilee Demo\nঅ্যাকাউন্ট নম্বর: 0000000000'],
  ].map(([code, label_bn, public_payment_destination]) => ({
    code, label_bn, public_payment_destination,
    instructions_bn: 'এগুলো পরীক্ষার জন্য নমুনা তথ্য। কোনো টাকা পাঠাবেন না।',
  })),
  contributions: [{ id: 1, label_bn: 'অনুদান', fixed_amount_minor: null }],
}
