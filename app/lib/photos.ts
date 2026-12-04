/**
 * Site photography. Real photos of African workers from Unsplash's free library (Unsplash License:
 * free for commercial use, no attribution required), served by Unsplash's image CDN with sizing.
 * To self-host later, download each id once and swap `src()` for the PocketJobs CDN.
 */
const ID = {
  uniform: "1787672357491-d43acdf974cb",
  armsCrossed: "1787672357797-f5fa35bb0d18",
  sweeping: "1752630167295-07e98da776f9",
  hardHats: "1773844389459-110d2b5e18e2",
  pipes: "1785096046242-6e5b9260c630",
  mopping: "1758273238415-01ec03d9ef27",
  cleaningGloves: "1758273238795-c284e5ae09b6",
  electrician: "1621905251918-48416bd8575a",
  electricianSeated: "1621905252507-b35492cc74b4",
  gardener: "1611258900587-7ec9262dac1c",
  gardenerKneeling: "1509100194014-d49809396daa",
  carpenter: "1645597454479-14cb0e8bcabe",
  woodwork: "1795818106475-f9cfd8777206",
  signPainter: "1779971685962-7b166587e75f",
  bikeMechanic: "1534789266363-adfa086f3f63",
  womanPhone: "1680879275304-bbe20f7e28fb",
  manPhone: "1726690394405-1a65bf4ba50a",
  manPhonePoint: "1676151216180-730ba55119f5",
  roofers: "1740825961434-e9287638592b",
  smilingWoman: "1668752741330-8adc5cef7485",
  movers: "1717934435997-3fa2e49309f0",
  barber: "1662210819678-42791e8255a9",
  hardHatInHand: "1621905252472-943afaa20e20",
  harare: "1721012970985-3ca71fe3877c",
} as const;

export type PhotoKey = keyof typeof ID;

export function src(key: PhotoKey, w = 1200, h?: number) {
  return `https://images.unsplash.com/photo-${ID[key]}?auto=format&fit=crop&w=${w}${h ? `&h=${h}` : ""}&q=80`;
}
