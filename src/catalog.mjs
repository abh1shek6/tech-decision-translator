/**
 * Curated accessory catalog — synthetic demonstration data.
 *
 * IMPORTANT: This is the first supported category for the Tech Product
 * Advisor prototype. It is not an exhaustive shopping catalog or an
 * organization's approved-vendor list.
 *
 * Manufacturer specifications come from the linked official pages;
 * verification dates are recorded per claim.  PRICES ARE ENTIRELY SYNTHETIC
 * static demo values — they do not reflect any real seller price, street
 * price, or list price.  Never present these prices as real purchasing data.
 *
 * Dock charging power thresholds (preferredDockPowerW):
 *   These are DEMO PROFILE ASSUMPTIONS based on the minimum USB-C PD wattage
 *   documented for the product family in the linked source.  The exact
 *   wattage required depends on the specific SKU, the original charger
 *   supplied with that unit, and the workload.  A dock that meets this
 *   threshold passes the check for demo purposes; buyers must confirm the
 *   actual requirement for each device before purchase.
 *
 * External-display limits (maxExternalDisplays):
 *   This catalog caps maxExternalDisplays at 2 because the UI and
 *   compatibility engine only model one or two external displays.  Some
 *   devices support more than 2 external displays in certain configurations;
 *   where the source documents a higher limit, the source claim records the
 *   full documented value and the reason for the demo cap.
 *
 * Dell Catalog API note:
 *   Dell offers a Premier Catalog API for organisations with a Dell Premier
 *   page.  Prerequisites include an established Dell Premier account,
 *   procurement-system integration, Dell integration-team setup, a
 *   subscription, and OAuth authentication.
 *   Reference: https://developer.dell.com/apis/42342cfa-92ad-48f2-818c-b9922ac24e8e/versions/2.0.0
 *   Generic or unauthenticated REST catalog access to live Dell inventory is
 *   not publicly available.  No equivalent vendor catalog API was verified for
 *   CalDigit or Lenovo at the time of writing; those vendors are not cited
 *   here.  This catalog is maintained manually with direct links to official
 *   spec pages and recorded verification dates.
 */

const verifiedAt = '2026-11-28';

export const catalog = {
  laptops: [
    // ------------------------------------------------------------------ Apple
    {
      id: 'macbook-air-m3-13',
      category: 'laptop',
      brand: 'Apple',
      name: 'MacBook Air 13-inch (M3)',
      specs: {
        os: 'macOS',
        hostProtocols: ['thunderbolt4', 'usb-c-dp-alt-mode'],
        maxExternalDisplays: 1,
        // DEMO PROFILE ASSUMPTION: Apple documents USB-C power delivery for
        // this family; 70 W is a conservative demo threshold.  Actual wattage
        // required depends on the specific unit and workload.  Confirm before
        // procurement.
        preferredDockPowerW: 70,
        dockPowerNote: 'Demo assumption: 70 W is a conservative USB-C PD threshold based on Apple documentation for this family. Confirm the exact unit requirement before purchase.',
        limitation:
          'A second external display is only possible with the lid closed (clamshell mode). ' +
          'Clamshell mode requires an external keyboard and mouse and is outside this demo\'s scope.',
      },
      sourceClaims: [
        claim(
          'ports',
          '2 Thunderbolt / USB 4 ports with DisplayPort output',
          'https://support.apple.com/en-us/118551',
          'Apple lists two Thunderbolt / USB 4 ports with DisplayPort output.',
        ),
        claim(
          'externalDisplays',
          'One external display while open; a second display possible only with lid closed',
          'https://support.apple.com/en-us/118551',
          'Apple documents one display while open and two displays only with the lid closed (clamshell mode).',
        ),
        claim(
          'charging',
          'USB-C power delivery supported; 70 W used as conservative demo profile threshold',
          'https://support.apple.com/en-us/118551',
          'Apple documents USB-C power delivery for this family. 70 W is a conservative demo profile threshold. Confirm the exact unit and workload requirement before purchase.',
        ),
      ],
    },
    {
      id: 'macbook-pro-m4-14',
      category: 'laptop',
      brand: 'Apple',
      name: 'MacBook Pro 14-inch (M4)',
      specs: {
        os: 'macOS',
        hostProtocols: ['thunderbolt4', 'usb-c-dp-alt-mode'],
        maxExternalDisplays: 2,
        // DEMO PROFILE ASSUMPTION: Apple lists 96 W as a fast-charge option
        // for this family.  Actual wattage required depends on the specific
        // unit and workload. Confirm before purchase.
        preferredDockPowerW: 96,
        dockPowerNote: 'Demo assumption: 96 W is the documented fast-charge option for this Apple family. Confirm the exact unit requirement before purchase.',
      },
      sourceClaims: [
        claim(
          'ports',
          '3 Thunderbolt 4 / USB-C ports with DisplayPort output',
          'https://support.apple.com/en-asia/121552',
          'Apple lists three Thunderbolt 4 / USB-C ports with DisplayPort output.',
        ),
        claim(
          'externalDisplays',
          'Up to two external displays at up to 6K / 60 Hz',
          'https://support.apple.com/en-asia/121552',
          'Apple documents support for two external displays up to 6K at 60 Hz.',
        ),
        claim(
          'charging',
          '96 W documented as fast-charge option per Apple (demo profile assumption)',
          'https://support.apple.com/en-asia/121552',
          'Apple lists 96 W as a fast-charge option for this family. Used as the demo profile threshold. Confirm the exact unit and workload requirement before purchase.',
        ),
      ],
    },
    // ------------------------------------------------------------------ Lenovo
    {
      id: 'lenovo-thinkpad-x1-carbon-gen12',
      category: 'laptop',
      brand: 'Lenovo',
      name: 'ThinkPad X1 Carbon Gen 12',
      specs: {
        os: 'Windows 11',
        hostProtocols: ['thunderbolt4', 'usb-c-dp-alt-mode'],
        // PSREF documents up to 4 independent displays (native + 3 external).
        // This demo caps at 2 because the UI and engine only model 1–2 external
        // displays; the source claim records the full documented value.
        maxExternalDisplays: 2,
        // DEMO PROFILE ASSUMPTION: Lenovo PSREF lists 65 W USB-C PD 3.0 as the
        // documented minimum for the X1 Carbon Gen 12 family.  Actual wattage
        // required depends on the specific SKU and workload. Buyers must
        // confirm the exact unit's charger spec before purchase.
        preferredDockPowerW: 65,
        dockPowerNote: 'Demo assumption: 65 W is the documented USB-C PD minimum for this family per Lenovo PSREF. Confirm the exact SKU requirement before purchase.',
      },
      sourceClaims: [
        claim(
          'ports',
          '2 Thunderbolt 4 (USB4 40Gbps) ports',
          'https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_X1_Carbon_Gen_12/ThinkPad_X1_Carbon_Gen_12_Spec.PDF',
          'Lenovo PSREF lists two Thunderbolt 4 (USB4 40Gbps) ports on the X1 Carbon Gen 12.',
        ),
        claim(
          'externalDisplays',
          'Up to 4 independent displays (native + up to 3 external) per Lenovo PSREF; demo caps at 2 external',
          'https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_X1_Carbon_Gen_12/ThinkPad_X1_Carbon_Gen_12_Spec.PDF',
          'Lenovo PSREF documents up to 4 independent displays for the X1 Carbon Gen 12. This demo models a maximum of 2 external displays; additional displays may be possible in some configurations.',
        ),
        claim(
          'charging',
          '65 W USB-C PD 3.0 documented as family minimum per Lenovo PSREF (demo profile assumption)',
          'https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_X1_Carbon_Gen_12/ThinkPad_X1_Carbon_Gen_12_Spec.PDF',
          'Lenovo PSREF documents 65 W USB-C PD 3.0. Used as a conservative demo profile threshold. Confirm the exact SKU and supplied-charger wattage before purchase.',
        ),
      ],
    },
    // ------------------------------------------------------------------ Dell
    {
      id: 'dell-latitude-5550',
      category: 'laptop',
      brand: 'Dell',
      name: 'Dell Latitude 5550',
      specs: {
        os: 'Windows 11',
        hostProtocols: ['thunderbolt4', 'usb-c-dp-alt-mode'],
        // Dell's setup guide documents up to 4 external 4K displays via TB4,
        // subject to graphics configuration.  This demo caps at 2 because the
        // UI and engine only model 1–2 external displays; the source claim
        // records the full documented value and the graphics caveat.
        maxExternalDisplays: 2,
        // DEMO PROFILE ASSUMPTION: Dell documents 65 W USB-C PD for this
        // family. Actual requirement depends on SKU, GPU config, and workload.
        // Buyers must confirm the exact unit's charger spec before purchase.
        preferredDockPowerW: 65,
        dockPowerNote: 'Demo assumption: 65 W is the documented USB-C PD minimum for this family per Dell specs. Actual requirement depends on graphics config and workload. Confirm the exact SKU requirement before purchase.',
      },
      sourceClaims: [
        claim(
          'ports',
          '1 Thunderbolt 4 (USB4 Gen 3×2 Type-C) port',
          'https://www.dell.com/en-us/shop/dell-laptops/latitude-5550-laptop/spd/latitude-15-5550-laptop',
          'Dell specs page lists one Thunderbolt 4 (USB4 Gen 3×2) port on the Latitude 5550.',
        ),
        claim(
          'externalDisplays',
          'Up to 4 external 4K displays via Thunderbolt 4, subject to graphics configuration; demo caps at 2 external',
          'https://www.dell.com/en-us/shop/dell-laptops/latitude-5550-laptop/spd/latitude-15-5550-laptop',
          'Dell\'s setup guide documents up to 4 external 4K displays or one 8K display via Thunderbolt 4, subject to the graphics configuration of the specific unit. This demo models a maximum of 2 external displays.',
        ),
        claim(
          'charging',
          '65 W USB-C PD documented for this family per Dell specs (demo profile assumption)',
          'https://www.dell.com/en-us/shop/dell-laptops/latitude-5550-laptop/spd/latitude-15-5550-laptop',
          'Dell documents 65 W USB-C PD for the Latitude 5550 family. Used as a conservative demo profile threshold. Confirm the exact SKU and graphics configuration before purchase.',
        ),
      ],
    },
  ],

  docks: [
    // ------------------------------------------------------------- CalDigit TB4
    {
      id: 'caldigit-ts4',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit TS4 Thunderbolt Station 4',
      priceSnapshotUsd: 399,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        requiredHostProtocol: 'thunderbolt4',
        supportedOperatingSystems: ['macOS', 'Windows 11'],
        maxExternalDisplays: 2,
        maxResolutionPerDisplay: '4k',
        maxRefreshHz: 60,
        powerDeliveryW: 98,
        displayOutputs: ['DisplayPort', 'USB-C'],
        adapterNote: 'A second display may require a compatible USB-C/Thunderbolt to DisplayPort adapter.',
      },
      sourceClaims: [
        claim(
          'hostConnection',
          'Thunderbolt 4 / USB4 host connection',
          'https://www.caldigit.com/thunderbolt-station-4/',
          'CalDigit lists Thunderbolt 4 / USB4 host connectivity.',
        ),
        claim(
          'powerDelivery',
          'Up to 98 W laptop charging',
          'https://www.caldigit.com/thunderbolt-station-4/',
          'CalDigit lists up to 98 W laptop charging.',
        ),
        claim(
          'displaySupport',
          'Dual-display capability depends on host; dual 4K / 60 Hz supported on compatible hosts',
          'https://www.caldigit.com/thunderbolt-station-4/',
          'CalDigit documents dual-display support and notes that host capability matters.',
        ),
      ],
    },
    // ------------------------------------------------------------- CalDigit USB-C Pro
    {
      id: 'caldigit-usbc-pro',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit USB-C Pro Dock',
      priceSnapshotUsd: 249,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        requiredHostProtocol: 'usb-c-dp-alt-mode',
        supportedOperatingSystems: ['macOS', 'Windows 11'],
        maxExternalDisplays: 2,
        maxResolutionPerDisplay: '4k',
        maxRefreshHz: 60,
        powerDeliveryW: 85,
        displayOutputs: ['DisplayPort'],
      },
      sourceClaims: [
        claim(
          'hostConnection',
          'USB-C and Thunderbolt 3 host support',
          'https://www.caldigit.com/usb-c-pro-dock/',
          'CalDigit lists USB-C and Thunderbolt 3 host support.',
        ),
        claim(
          'powerDelivery',
          'Up to 85 W charging',
          'https://www.caldigit.com/usb-c-pro-dock/',
          'CalDigit lists up to 85 W laptop charging.',
        ),
        claim(
          'displaySupport',
          'Two DisplayPort outputs; dual 4K / 60 Hz depends on host support',
          'https://www.caldigit.com/usb-c-pro-dock/',
          'CalDigit documents two DisplayPort outputs and host-dependent dual-display capability.',
        ),
      ],
    },
    // ------------------------------------------------------------- CalDigit SOHO
    {
      id: 'caldigit-soho',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit USB-C SOHO Dock',
      priceSnapshotUsd: 99,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        requiredHostProtocol: 'usb-c-dp-alt-mode',
        supportedOperatingSystems: ['macOS', 'Windows 11'],
        maxExternalDisplays: 1,
        maxResolutionPerDisplay: '4k',
        maxRefreshHz: 60,
        powerDeliveryW: 100,
        displayOutputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim(
          'hostConnection',
          'USB-C or Thunderbolt 3 host connection',
          'https://www.caldigit.com/introducing-the-usb-c-soho-dock/',
          'CalDigit lists USB-C and Thunderbolt 3 host compatibility.',
        ),
        claim(
          'powerDelivery',
          'Up to 100 W pass-through charging',
          'https://www.caldigit.com/introducing-the-usb-c-soho-dock/',
          'CalDigit lists up to 100 W USB-C pass-through charging.',
        ),
        claim(
          'displaySupport',
          'One 4K / 60 Hz display through HDMI 2.0b or DisplayPort 1.4',
          'https://www.caldigit.com/introducing-the-usb-c-soho-dock/',
          'CalDigit documents one 4K / 60 Hz display; macOS dual-display use mirrors rather than extends.',
        ),
      ],
    },
    // ------------------------------------------------------------- Lenovo ThinkPad Universal TB4
    {
      id: 'lenovo-tb4-universal',
      category: 'dock',
      brand: 'Lenovo',
      name: 'Lenovo ThinkPad Universal Thunderbolt 4 Dock',
      priceSnapshotUsd: 299,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        requiredHostProtocol: 'thunderbolt4',
        supportedOperatingSystems: ['macOS', 'Windows 11'],
        maxExternalDisplays: 2,
        maxResolutionPerDisplay: '4k',
        maxRefreshHz: 60,
        powerDeliveryW: 100,
        displayOutputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim(
          'hostConnection',
          'Thunderbolt 4 host connection required',
          'https://www.lenovo.com/us/en/p/accessories-and-software/docking/thunderbolt-docks/40b00135us',
          'Lenovo lists Thunderbolt 4 host connectivity for this dock.',
        ),
        claim(
          'powerDelivery',
          'Up to 100 W laptop charging via Thunderbolt 4',
          'https://www.lenovo.com/us/en/p/accessories-and-software/docking/thunderbolt-docks/40b00135us',
          'Lenovo lists up to 100 W power delivery to the host laptop.',
        ),
        claim(
          'displaySupport',
          'Two display outputs (DisplayPort + HDMI); up to dual 4K / 60 Hz on compatible hosts',
          'https://www.lenovo.com/us/en/p/accessories-and-software/docking/thunderbolt-docks/40b00135us',
          'Lenovo documents two video outputs supporting up to 4K / 60 Hz with compatible hosts.',
        ),
      ],
    },
  ],

  monitors: [
    // ---------------------------------------------------------------- Dell U2723QE (4K)
    {
      id: 'dell-u2723qe',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell UltraSharp U2723QE',
      priceSnapshotUsd: 499,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        resolutionTier: '4k',
        refreshHz: 60,
        inputs: ['DisplayPort', 'HDMI', 'USB-C'],
      },
      sourceClaims: [
        claim(
          'display',
          '3840 × 2160 at 60 Hz',
          'https://www.dell.com/en-gb/shop/u2723qe-monitor/apd/210-bcxk/monitors-monitor-accessories',
          'Dell lists 3840 × 2160 resolution at 60 Hz.',
        ),
        claim(
          'inputs',
          'DisplayPort 1.4, HDMI, and USB-C inputs',
          'https://www.dell.com/en-gb/shop/u2723qe-monitor/apd/210-bcxk/monitors-monitor-accessories',
          'Dell lists DisplayPort, HDMI, and USB-C inputs.',
        ),
      ],
    },
    // ---------------------------------------------------------------- Dell G2724D (QHD high-refresh)
    {
      id: 'dell-g2724d',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell G2724D Gaming Monitor',
      priceSnapshotUsd: 259,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        resolutionTier: 'qhd',
        refreshHz: 165,
        inputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim(
          'display',
          '2560 × 1440 at up to 165 Hz via DisplayPort',
          'https://www.dell.com/en-us/shop/dell-27-gaming-monitor-g2724d/apd/210-bhxc/monitors-monitor-accessories',
          'Dell lists QHD resolution and up to 165 Hz through DisplayPort.',
        ),
        claim(
          'inputs',
          'DisplayPort 1.4 and HDMI inputs',
          'https://www.dell.com/en-us/shop/dell-27-gaming-monitor-g2724d/apd/210-bhxc/monitors-monitor-accessories',
          'Dell lists DisplayPort 1.4 and HDMI inputs.',
        ),
      ],
    },
    // ---------------------------------------------------------------- Dell P2425H (Full HD)
    {
      id: 'dell-p2425h',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell P2425H Monitor',
      priceSnapshotUsd: 179,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        resolutionTier: 'fhd',
        refreshHz: 100,
        inputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim(
          'display',
          '1920 × 1080 at 100 Hz',
          'https://www.dell.com/en-us/shop/p2425h-monitor/apd/210-bmgh/monitors-monitor-accessories',
          'Dell lists Full HD resolution at 100 Hz.',
        ),
        claim(
          'inputs',
          'DisplayPort 1.2 and HDMI inputs',
          'https://www.dell.com/en-us/shop/p2425h-monitor/apd/210-bmgh/monitors-monitor-accessories',
          'Dell lists DisplayPort 1.2 and HDMI inputs.',
        ),
      ],
    },
    // ---------------------------------------------------------------- LG 27UK850-W (4K USB-C)
    {
      id: 'lg-27uk850-w',
      category: 'monitor',
      brand: 'LG',
      name: 'LG 27UK850-W 4K UHD Monitor',
      priceSnapshotUsd: 429,
      priceSnapshotLabel: 'Synthetic demo price — not a real seller price',
      specs: {
        resolutionTier: '4k',
        refreshHz: 60,
        inputs: ['DisplayPort', 'HDMI', 'USB-C'],
      },
      sourceClaims: [
        claim(
          'display',
          '3840 × 2160 at 60 Hz',
          'https://www.lg.com/us/monitors/lg-27UK850-W-4k-uhd-led-monitor',
          'LG lists 3840 × 2160 (4K UHD) at 60 Hz.',
        ),
        claim(
          'inputs',
          'DisplayPort 1.4, HDMI 2.0 (×2), and USB-C inputs',
          'https://www.lg.com/us/monitors/lg-27UK850-W-4k-uhd-led-monitor',
          'LG lists DisplayPort, HDMI, and USB-C inputs on the 27UK850-W.',
        ),
      ],
    },
  ],
};

export function publicCatalog() {
  return structuredClone(catalog);
}

function claim(field, value, sourceUrl, summary) {
  return { field, value, sourceUrl, summary, verifiedAt };
}
