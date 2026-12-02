export type DiscountValidityState = 'active' | 'expired' | 'pending';

export interface DiscountCriteria {
  eventId?:    number | null;
  categoryId?: number | null;
  state?:      DiscountValidityState;
  // true = `discount_promo_type='none'` (auto-applies at reservation);
  // false = `discount_promo_type!='none'` (requires a code to be entered).
  // The SUT gates seat-side attachment on promo_type, not on whether
  // `discount_promo` is populated — a 'fix'-type discount with an empty
  // code still won't auto-apply.
  autoApply?:  boolean;
}

export interface Discount {
  id:         number;
  name:       string;
  eventId:    number | null;
  categoryId: number | null;
  type:       string;
  value:      number;
  active:     string;
  promo:      string | null;
  begin:      string | null;
  end:        string | null;
}
