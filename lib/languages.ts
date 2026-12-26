export const languages = [
  {
    code: "hi-IN",
    name: "Hindi",
    native: "हिन्दी",
    speaker: "roopa_hi_companion",
  },
  {
    code: "en-IN",
    name: "English",
    native: "English",
    speaker: "aparna_en_companion",
  },
  {
    code: "bn-IN",
    name: "Bengali",
    native: "বাংলা",
    speaker: "roopa_bn_conversational",
  },
  {
    code: "gu-IN",
    name: "Gujarati",
    native: "ગુજરાતી",
    speaker: "pooja_gu_conversational",
  },
  {
    code: "kn-IN",
    name: "Kannada",
    native: "ಕನ್ನಡ",
    speaker: "chaitra_kn_conversation",
  },
  {
    code: "ml-IN",
    name: "Malayalam",
    native: "മലയാളം",
    speaker: "anagha_ml_companion",
  },
  {
    code: "mr-IN",
    name: "Marathi",
    native: "मराठी",
    speaker: "ishita_mr_conversational",
  },
  {
    code: "od-IN",
    name: "Odia",
    native: "ଓଡ଼ିଆ",
    speaker: "rashmita_or_companion",
  },
  {
    code: "pa-IN",
    name: "Punjabi",
    native: "ਪੰਜਾਬੀ",
    speaker: "anand_pa_conversation",
  },
  {
    code: "ta-IN",
    name: "Tamil",
    native: "தமிழ்",
    speaker: "meenakshi_ta_narration",
  },
  {
    code: "te-IN",
    name: "Telugu",
    native: "తెలుగు",
    speaker: "kavitha_te_conversation",
  },
];
export const language = (code: string) =>
  languages.find((lang) => lang.code === code);
export function nameOf(code: string) {
  return language(code)?.name ?? "Unknown";
}
