const sizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']

export const registrationPreview = {
  open: true as const,
  batches: [{ id: 1, passing_year: 2002 }, { id: 2, passing_year: 2015 }, { id: 3, passing_year: 2025 }],
  pricing: ['alumni', 'student', 'teacher', 'former_teacher', 'guest', 'other'].map(category => ({
    category, registration_fee_minor: 50_000, guest_fee_minor: 30_000,
    shirt_fee_minor: 15_000, available_sizes: sizes,
  })),
  paymentMethods: [
    ['bkash', 'বিকাশ'], ['nagad', 'নগদ'], ['rocket', 'রকেট'], ['bank', 'ব্যাংক ট্রান্সফার'],
  ].map(([code, label_bn]) => ({
    code, label_bn, public_payment_destination: '',
    instructions_bn: 'এটি পরীক্ষামূলক ফর্ম। এখানে কোনো টাকা পাঠানোর প্রয়োজন নেই।',
  })),
  contributions: [{ id: 1, label_bn: 'অনুদান', fixed_amount_minor: null }],
}
