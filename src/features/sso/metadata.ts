export interface ProviderDetails {
  entityId: string
  ssoUrl: string
  certificates: string[]
}

const MD = "urn:oasis:names:tc:SAML:2.0:metadata"
const DS = "http://www.w3.org/2000/09/xmldsig#"
const REDIRECT = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect"

/** Reads the file an identity provider offers for download. null = it isn't one. Never leaves the browser. */
export function readProviderMetadata(xml: string): ProviderDetails | null {
  const doc = new DOMParser().parseFromString(xml, "application/xml")
  const idp = doc.getElementsByTagNameNS(MD, "IDPSSODescriptor")[0]
  const entityId = idp?.closest("[entityID]")?.getAttribute("entityID")
  const ssoUrl = idp && [...idp.getElementsByTagNameNS(MD, "SingleSignOnService")].find((s) => s.getAttribute("Binding") === REDIRECT)?.getAttribute("Location")
  if (!idp || !entityId || !ssoUrl) return null
  // A key without a "use" is for signing too; "encryption" ones aren't.
  const keys = [...idp.getElementsByTagNameNS(MD, "KeyDescriptor")].filter((k) => k.getAttribute("use") !== "encryption")
  const certificates = keys.flatMap((k) => [...k.getElementsByTagNameNS(DS, "X509Certificate")].map((c) => c.textContent?.replace(/\s+/g, "") ?? "")).filter(Boolean)
  return certificates.length ? { entityId, ssoUrl, certificates: [...new Set(certificates)] } : null
}
