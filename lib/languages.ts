export const languages = [
  {code:"hi-IN",name:"Hindi",native:"हिन्दी",speaker:"roopa_hi_companion"},
  {code:"en-IN",name:"English",native:"English",speaker:"aparna_en_companion"},
];
export const language = (code:string) => languages.find(lang=>lang.code===code);
export function nameOf(code:string) {return language(code)?.name ?? 'Unknown';}
