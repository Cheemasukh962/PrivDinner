import type { InquiryRequest, InquiryResponse, Space, Venue } from "./types";

export function buildInquiry(
  req: InquiryRequest,
  venue: Venue,
  space: Space,
): InquiryResponse {
  const date = req.date ?? "a date to confirm";
  const diet = req.dietary?.length
    ? `Dietary notes: ${req.dietary.join(", ")}.`
    : "Please confirm vegetarian / vegan / gluten-free options.";
  const planner = req.planner_name ?? "our planner";

  const body = [
    `Hello ${venue.name} events team,`,
    "",
    `${planner} is researching a private dining option and would like to request a hold and a written quote — this is an inquiry, not a reservation.`,
    "",
    `Space: ${space.name}`,
    `Headcount: ${req.headcount}`,
    `Format: ${req.format}`,
    `Target date: ${date}`,
    diet,
    "",
    "Please confirm:",
    "1) seated and standing capacity for this room",
    "2) food-and-beverage minimum or per-person pricing",
    "3) whether the date is available for a hold",
    "",
    "Thank you.",
  ].join("\n");

  return {
    subject: `Inquiry / hold request — ${req.headcount} guests — ${space.name} at ${venue.name}`,
    body,
    to_email: venue.events_email,
    to_phone: venue.events_phone,
  };
}
