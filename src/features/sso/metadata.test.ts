// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { readProviderMetadata } from "./metadata"

const file = (extra = "") => `<?xml version="1.0"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="https://idp.example.com/entity">
  <md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    ${extra}
    <md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.example.com/post"/>
    <md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.example.com/redirect"/>
  </md:IDPSSODescriptor>
</md:EntityDescriptor>`
const key = (use: string, cert: string) => `<md:KeyDescriptor${use}><ds:KeyInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:X509Data><ds:X509Certificate>${cert}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>`

describe("provider metadata", () => {
  it("takes the redirect address and every signing certificate", () => {
    const xml = file(key(' use="signing"', "AAA\n  BBB") + key(' use="encryption"', "NOPE") + key("", "CCC"))
    expect(readProviderMetadata(xml)).toEqual({ entityId: "https://idp.example.com/entity", ssoUrl: "https://idp.example.com/redirect", certificates: ["AAABBB", "CCC"] })
  })
  it("refuses anything else", () => {
    expect(readProviderMetadata("<html></html>")).toBeNull()
    expect(readProviderMetadata("not xml")).toBeNull()
    expect(readProviderMetadata(file())).toBeNull() // no certificate
  })
})
