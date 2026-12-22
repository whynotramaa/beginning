import { fmtDate, fmtDateTime } from "./format";

type P = Record<string, string>;
type Text = { title: string; body: string };
const when = (p: P, l: string) => fmtDateTime(p.when!, l);

const en: Record<string, (p: P) => Text> = {
  booked: (p) => ({ title: "Your visit is booked", body: `${when(p, "en")}. Reference ${p.reference}.` }),
  cancelled: (p) => ({
    title: "Your visit was cancelled",
    body: `The visit on ${when(p, "en")} is cancelled. Reference ${p.reference}.`,
  }),
  rescheduled: (p) => ({
    title: "Your visit was moved",
    body: `The new time is ${when(p, "en")}. Reference ${p.reference}.`,
  }),
  reminder: (p) => ({ title: "Your visit is tomorrow", body: `${when(p, "en")}. Reference ${p.reference}.` }),
  token: (p) => ({
    title: `Your token is ${p.token}`,
    body: "You are checked in. Follow your place in the queue here.",
  }),
  called: (p) => ({ title: `${p.token} is being called`, body: "Please go to the consultation room." }),
  urgent_yes: () => ({ title: "Priority approved", body: "The doctor moved you ahead in the queue." }),
  urgent_no: () => ({
    title: "Priority not given",
    body: "You keep your place in the queue. If you feel worse, tell the clinic staff right away.",
  }),
  released: () => ({
    title: "New information from your visit",
    body: "The doctor shared a record with you. Sign in to read it.",
  }),
  follow_up: (p) => ({
    title: "Your follow-up is due",
    body: `The doctor asked to see you again around ${fmtDate(p.day!, "en")}. No visit is booked yet unless you made one.`,
  }),
  session: (p) => ({
    title: "Your therapy session is booked",
    body: `${when(p, "en")}. Sign in to read how to prepare.`,
  }),
  session_reminder: (p) => ({
    title: "Your therapy session is tomorrow",
    body: `${when(p, "en")}. Sign in to read how to prepare.`,
  }),
  membership: (p) => ({ title: "Your package ends soon", body: `It is valid until ${fmtDate(p.day!, "en")}.` }),
  message: () => ({ title: "New message from the clinic", body: "Sign in to read it." }),
  staff_booked: (p) => ({ title: "New booking", body: `${when(p, "en")}, ${p.reference}` }),
  staff_cancelled: (p) => ({ title: "Visit cancelled", body: `${when(p, "en")}, ${p.reference}` }),
  staff_rescheduled: (p) => ({ title: "Visit moved", body: `Now ${when(p, "en")}, ${p.reference}` }),
  staff_urgent: (p) => ({ title: "Priority request", body: `${p.token} asked to be seen sooner.` }),
  staff_message: () => ({ title: "New patient message", body: "Open the conversation to read it." }),
};

const ne: Record<string, (p: P) => Text> = {
  booked: (p) => ({ title: "तपाईंको भेट तय भयो", body: `${when(p, "ne")}। सन्दर्भ ${p.reference}।` }),
  cancelled: (p) => ({ title: "तपाईंको भेट रद्द भयो", body: `${when(p, "ne")} को भेट रद्द भयो। सन्दर्भ ${p.reference}।` }),
  rescheduled: (p) => ({ title: "तपाईंको भेटको समय सारियो", body: `नयाँ समय ${when(p, "ne")}। सन्दर्भ ${p.reference}।` }),
  reminder: (p) => ({ title: "तपाईंको भेट भोलि छ", body: `${when(p, "ne")}। सन्दर्भ ${p.reference}।` }),
  token: (p) => ({ title: `तपाईंको टोकन ${p.token} हो`, body: "तपाईं दर्ता हुनुभयो। लाइनमा आफ्नो स्थान यहाँ हेर्नुहोस्।" }),
  called: (p) => ({ title: `${p.token} लाई बोलाइँदैछ`, body: "कृपया परामर्श कोठामा जानुहोस्।" }),
  urgent_yes: () => ({ title: "प्राथमिकता स्वीकृत भयो", body: "चिकित्सकले तपाईंलाई लाइनमा अगाडि सार्नुभयो।" }),
  urgent_no: () => ({
    title: "प्राथमिकता दिइएन",
    body: "लाइनमा तपाईंको स्थान उस्तै छ। अवस्था बिग्रिएमा तुरुन्त क्लिनिकका कर्मचारीलाई भन्नुहोस्।",
  }),
  released: () => ({ title: "तपाईंको भेटको नयाँ जानकारी", body: "चिकित्सकले तपाईंसँग अभिलेख साझा गर्नुभयो। पढ्न लग इन गर्नुहोस्।" }),
  follow_up: (p) => ({
    title: "पुनः भेटको समय भयो",
    body: `चिकित्सकले ${fmtDate(p.day!, "ne")} तिर फेरि भेट्न भन्नुभएको छ। तपाईंले समय नलिएसम्म भेट तय हुँदैन।`,
  }),
  session: (p) => ({ title: "तपाईंको थेरापी तय भयो", body: `${when(p, "ne")}। तयारीबारे पढ्न लग इन गर्नुहोस्।` }),
  session_reminder: (p) => ({ title: "तपाईंको थेरापी भोलि छ", body: `${when(p, "ne")}। तयारीबारे पढ्न लग इन गर्नुहोस्।` }),
  membership: (p) => ({ title: "तपाईंको प्याकेज सकिँदैछ", body: `यो ${fmtDate(p.day!, "ne")} सम्म मान्य छ।` }),
  message: () => ({ title: "क्लिनिकबाट नयाँ सन्देश", body: "पढ्न लग इन गर्नुहोस्।" }),
};

export function notice(kind: string, params: P, lang: string): Text & { open: string } {
  const text = (lang === "ne" ? ne[kind] : undefined) ?? en[kind];
  if (!text) throw new Error(`No text for notification ${kind}`);
  return { ...text(params), open: lang === "ne" ? "खोल्नुहोस्" : "Open" };
}
