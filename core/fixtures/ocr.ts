// Fake OCR output from insurance cards and EOBs — invented people, plans and numbers, no real PHI.
// Layouts imitate common insurer card/EOB styles; spacing and casing are messy on purpose (that's what OCR gives).

export const CARD_UHC_STYLE = `UnitedHealthcare
Choice Plus PPO
Member: JANE Q SAMPLE
Member ID: 912345678
Group Number: 0712345
Rx Bin: 610279  Rx PCN: 9999  Rx Grp: UHEALTH
Payer ID 87726
Generic $10   Preferred Brand $40
Non-Preferred $75   Specialty 20%`;

export const CARD_BCBS_STYLE = `BlueCross BlueShield
Blue Advantage PPO
IDENTIFICATION NUMBER  XYZ123456789
GROUP 00438291
RxBIN 003858   RxPCN A4   RxGRP RX4291
Deductible $1,500   Out-of-Pocket Max $6,000
Rx $10/$35/$70`;

export const CARD_AETNA_STYLE = `aetna
Open Access Aetna Select
Member ID W123456789
Group # 285431-010-00001
RX BIN 610502  RX PCN ADV  RX GRP RX8831
Office Visit $25  Specialist $50
Preferred pharmacy: Walgreens`;

export const EOB_COMMERCIAL = `Explanation of Benefits — THIS IS NOT A BILL
Statement date 09/30/2026
Plan: Sample Health Gold PPO
Deductible Information (In-network)
Individual deductible $2,000.00 Met $820.00 Remaining $1,180.00
Out-of-pocket maximum $6,500.00
Out-of-pocket met to date $1,040.00`;

export const EOB_PART_D = `Your Medicare Part D Explanation of Benefits
Sample Value Rx Plan (PDP)
Year-to-date totals: January - September 2026
You're in Stage 1: Yearly Deductible
The amount of your deductible is $615.00
You've paid $412.55 toward your deductible
Preferred pharmacy: Walmart
Tier 1 Preferred Generic $0   Tier 2 Generic $5
Preferred Brand $47   Non-Preferred Drug 40%`;

// Blurry photo: low OCR confidence and broken words. Nothing should be filled in.
export const CARD_BLURRY = `Un1tedHea|thc ar3
M3mb er 1D 9l2 34
D3duct ible $1,5OO
Rx Bin 61O27`;
