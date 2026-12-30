export interface NumericClaimCheck {

  claim: string;

  evidence_id: string;

  scope:
    | 'original_source'
    | 'arithmetic'
    | 'unknown';

  status:
    | 'supported'
    | 'contradicted'
    | 'inconclusive';

  reason: string;

  claimed_value: number | null;

  actual: number | null;
}
