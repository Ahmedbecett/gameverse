import { rateLimit } from './db';

/* Public form protection: conservative fixed windows, keyed per action + email/IP. */
export const limits = {
  otp: (email: string) => rateLimit(`otp:${email}`, 5, 3600),
  otpVerify: (email: string) => rateLimit(`otpv:${email}`, 10, 3600),
  playSession: (ip: string) => rateLimit(`play:${ip}`, 120, 3600),
  claim: (ip: string) => rateLimit(`claim:${ip}`, 10, 3600),
  downloadLog: (ip: string) => rateLimit(`dl:${ip}`, 60, 3600),
  review: (ip: string) => rateLimit(`rev:${ip}`, 10, 3600),
  pageview: (ip: string) => rateLimit(`pv:${ip}`, 240, 3600),
  digestPreview: (uid: string) => rateLimit(`digp:${uid}`, 1, 3600),
  digestAdmin: (uid: string) => rateLimit(`diga:${uid}`, 3, 3600),
  report: (ip: string) => rateLimit(`rep:${ip}`, 10, 3600),
  support: (email: string) => rateLimit(`sup:${email}`, 5, 3600),
  supportIp: (ip: string) => rateLimit(`supip:${ip}`, 10, 3600),
  devWrite: (email: string) => rateLimit(`dev:${email}`, 60, 3600),
  devUpload: (email: string) => rateLimit(`devup:${email}`, 20, 3600),
  partnership: (email: string) => rateLimit(`partner:${email}`, 3, 3600),
  partnershipIp: (ip: string) => rateLimit(`partnerip:${ip}`, 6, 3600),
  adminWrite: (email: string) => rateLimit(`admw:${email}`, Number(process.env.ADMIN_RATE_LIMIT_PER_HOUR ?? 60), 3600)
};
