import { describe, expect, it } from "vitest";
import { isOpenNow } from "./hours";

// 2026-10-21 is a Wednesday.
const at = (day: "Mo" | "We" | "Sa" | "Su", time: string) => {
  const date = { Mo: 19, We: 21, Sa: 24, Su: 25 }[day];
  return new Date(`2026-10-${date}T${time}:00`);
};

describe("isOpenNow", () => {
  it("handles 24/7 and simple weekday hours", () => {
    expect(isOpenNow("24/7", at("Su", "03:00"))).toBe(true);
    expect(isOpenNow("Mo-Fr 08:00-21:00", at("We", "10:00"))).toBe(true);
    expect(isOpenNow("Mo-Fr 08:00-21:00", at("We", "21:00"))).toBe(false);
    expect(isOpenNow("Mo-Fr 08:00-21:00", at("Sa", "10:00"))).toBe(false); // no rule for Saturday = closed
  });

  it("lets later rules override earlier ones, incl. wrap-around day ranges and off", () => {
    const cvs = "Th-Tu 07:00-23:00; We 10:00-20:00"; // a real OSM value from the results page
    expect(isOpenNow(cvs, at("We", "09:00"))).toBe(false);
    expect(isOpenNow(cvs, at("We", "11:00"))).toBe(true);
    expect(isOpenNow(cvs, at("Mo", "08:00"))).toBe(true);
    expect(isOpenNow("Mo-Sa 08:00-22:00; Su off", at("Su", "12:00"))).toBe(false);
    expect(isOpenNow("Mo-Fr 09:00-17:00; Sa,Su 10:00-14:00; PH off", at("Sa", "11:00"))).toBe(true);
  });

  it("supports split hours and overnight spans", () => {
    expect(isOpenNow("Mo-Su 08:00-12:00,13:00-18:00", at("We", "12:30"))).toBe(false);
    expect(isOpenNow("Mo-Su 08:00-12:00, 13:00-18:00", at("We", "13:30"))).toBe(true);
    expect(isOpenNow("Mo-Su 18:00-02:00", at("We", "23:00"))).toBe(true);
  });

  it("returns null instead of guessing on formats it doesn't understand", () => {
    expect(isOpenNow("Jan-Mar Mo-Fr 08:00-18:00", at("We", "10:00"))).toBeNull();
    expect(isOpenNow("sunrise-sunset", at("We", "10:00"))).toBeNull();
    expect(isOpenNow("Mo-Xx 08:00-18:00", at("We", "10:00"))).toBeNull();
  });
});
