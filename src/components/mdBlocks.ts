export const LIST = /^\\s*([-*+•]|\\d+[.)])\\s+(.*)$/;
export const HR = /^\\s*(---+|\\*\\*\\*+|___+)\\s*$/;
export const H = /^(#{1,6})\\s+(.*?)\\s*#*\\s*$/;
export const FENCE = /^\\s*```/;

export const isStart = (l: string): boolean =>
  FENCE.test(l) || H.test(l) || /^\\s*>\\s?/.test(l) || HR.test(l) || LIST.test(l);
