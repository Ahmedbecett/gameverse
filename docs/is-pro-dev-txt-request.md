# Request for the `is-pro.dev` root TXT record

Send this to the operator of the free subdomain service (public contact:
`fd@lighthosting.eu.org`, or the Discord server linked from
https://is-pro.dev/contact/). The verification token is not a secret; it only
proves ownership of the requested hostname to Vercel.

## Subject
TXT record request for Vercel verification of gamevers.is-pro.dev

## Body
Hello,

I use the free subdomain `gamevers.is-pro.dev` for the GameVerse project on
Vercel. The CNAME record on the subdomain is already configured and Vercel
accepts it, but Vercel also requires a TXT record on the root zone to confirm
ownership of `is-pro.dev`. I do not have permission to edit records on the root
zone.

Could you please add the following TXT record to the `is-pro.dev` zone?

Type: TXT
Name: _vercel.is-pro.dev
Value: vc-domain-verify=gamevers.is-pro.dev,5053592168c0f1ce8564

Please keep the existing CNAME on `gamevers.is-pro.dev` unchanged. Once the TXT
record is visible, I will verify the domain in Vercel and make it the primary
domain. Thank you.
