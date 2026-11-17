/**
 * Curated demonstration catalog.
 *
 * Product facts come from the linked manufacturer pages. Price snapshots are
 * synthetic, intentionally static demo values and must never be read as live
 * seller data. Every decision-critical product fact retains a source claim.
 */

const verifiedAt = '2026-11-17';

export const catalog = {
  laptops: [
    {
      id: 'macbook-air-m3-13',
      category: 'laptop',
      brand: 'Apple',
      name: 'MacBook Air 13-inch (M3)',
      specs: {
        os: 'macOS',
        hostProtocols: ['thunderbolt4', 'usb-c-dp-alt-mode'],
        maxExternalDisplays: 1,
        preferredDockPowerW: 70,
        limitation: 'A second external display needs clamshell mode. Clamshell mode is outside this MVP.',
      },
      sourceClaims: [
        claim('ports', '2 Thunderbolt / USB 4 ports with DisplayPort output', 'https://support.apple.com/en-us/118551', 'Apple lists two Thunderbolt / USB 4 ports with DisplayPort output.'),
        claim('externalDisplays', 'One external display while open; a second display is possible only with the lid closed', 'https://support.apple.com/en-us/118551', 'Apple documents one display while open and two displays only with the lid closed.'),
        claim('charging', 'Supports USB-C power delivery; 70 W is used as this demo’s preferred dock-power threshold', 'https://support.apple.com/en-us/118551', 'This prototype uses a documented power configuration as a conservative demo threshold.'),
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
        preferredDockPowerW: 96,
      },
      sourceClaims: [
        claim('ports', '3 Thunderbolt 4 / USB-C ports with DisplayPort output', 'https://support.apple.com/en-asia/121552', 'Apple lists three Thunderbolt 4 / USB-C ports with DisplayPort output.'),
        claim('externalDisplays', 'Up to two external displays at up to 6K / 60 Hz', 'https://support.apple.com/en-asia/121552', 'Apple documents support for two external displays up to 6K at 60 Hz.'),
        claim('charging', '96 W supports fast charging', 'https://support.apple.com/en-asia/121552', 'Apple lists 96 W as a fast-charge option; this demo uses it as the preferred dock-power threshold.'),
      ],
    },
  ],
  docks: [
    {
      id: 'caldigit-ts4',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit TS4 Thunderbolt Station 4',
      priceSnapshotUsd: 399,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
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
        claim('hostConnection', 'Thunderbolt 4 / USB4 host connection', 'https://www.caldigit.com/thunderbolt-station-4/', 'CalDigit lists Thunderbolt 4 / USB4 host connectivity.'),
        claim('powerDelivery', 'Up to 98 W laptop charging', 'https://www.caldigit.com/thunderbolt-station-4/', 'CalDigit lists up to 98 W laptop charging.'),
        claim('displaySupport', 'Dual-display capability depends on the host computer; dual 4K / 60 is supported on compatible hosts', 'https://www.caldigit.com/thunderbolt-station-4/', 'CalDigit documents dual-display support and notes that host capability matters.'),
      ],
    },
    {
      id: 'caldigit-usbc-pro',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit USB-C Pro Dock',
      priceSnapshotUsd: 249,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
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
        claim('hostConnection', 'USB-C and Thunderbolt 3 host support', 'https://www.caldigit.com/usb-c-pro-dock/', 'CalDigit lists USB-C and Thunderbolt 3 host support.'),
        claim('powerDelivery', 'Up to 85 W charging', 'https://www.caldigit.com/usb-c-pro-dock/', 'CalDigit lists up to 85 W laptop charging.'),
        claim('displaySupport', 'Two DisplayPort outputs; dual 4K / 60 depends on host support', 'https://www.caldigit.com/usb-c-pro-dock/', 'CalDigit documents two DisplayPort outputs and host-dependent dual-display capability.'),
      ],
    },
    {
      id: 'caldigit-soho',
      category: 'dock',
      brand: 'CalDigit',
      name: 'CalDigit USB-C SOHO Dock',
      priceSnapshotUsd: 99,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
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
        claim('hostConnection', 'USB-C or Thunderbolt 3 host connection', 'https://www.caldigit.com/introducing-the-usb-c-soho-dock/', 'CalDigit lists USB-C and Thunderbolt 3 host compatibility.'),
        claim('powerDelivery', 'Up to 100 W pass-through charging', 'https://www.caldigit.com/introducing-the-usb-c-soho-dock/', 'CalDigit lists up to 100 W USB-C pass-through charging.'),
        claim('displaySupport', 'One 4K / 60 display through HDMI 2.0b or DisplayPort 1.4', 'https://www.caldigit.com/introducing-the-usb-c-soho-dock/', 'CalDigit documents one 4K / 60 display; macOS dual-display use mirrors rather than extends.'),
      ],
    },
  ],
  monitors: [
    {
      id: 'dell-u2723qe',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell UltraSharp U2723QE',
      priceSnapshotUsd: 499,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
      specs: {
        resolutionTier: '4k',
        refreshHz: 60,
        inputs: ['DisplayPort', 'HDMI', 'USB-C'],
      },
      sourceClaims: [
        claim('display', '3840 × 2160 at 60 Hz', 'https://www.dell.com/en-gb/shop/u2723qe-monitor/apd/210-bcxk/monitors-monitor-accessories', 'Dell lists 3840 × 2160 resolution at 60 Hz.'),
        claim('inputs', 'DisplayPort 1.4, HDMI, and USB-C inputs', 'https://www.dell.com/en-gb/shop/u2723qe-monitor/apd/210-bcxk/monitors-monitor-accessories', 'Dell lists DisplayPort, HDMI, and USB-C inputs.'),
      ],
    },
    {
      id: 'dell-g2724d',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell G2724D Gaming Monitor',
      priceSnapshotUsd: 259,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
      specs: {
        resolutionTier: 'qhd',
        refreshHz: 165,
        inputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim('display', '2560 × 1440 at up to 165 Hz via DisplayPort', 'https://www.dell.com/en-us/shop/dell-27-gaming-monitor-g2724d/apd/210-bhxc/monitors-monitor-accessories', 'Dell lists QHD resolution and up to 165 Hz through DisplayPort.'),
        claim('inputs', 'DisplayPort 1.4 and HDMI inputs', 'https://www.dell.com/en-us/shop/dell-27-gaming-monitor-g2724d/apd/210-bhxc/monitors-monitor-accessories', 'Dell lists DisplayPort 1.4 and HDMI inputs.'),
      ],
    },
    {
      id: 'dell-p2425h',
      category: 'monitor',
      brand: 'Dell',
      name: 'Dell P2425H Monitor',
      priceSnapshotUsd: 179,
      priceSnapshotLabel: 'Synthetic demo price snapshot',
      specs: {
        resolutionTier: 'fhd',
        refreshHz: 100,
        inputs: ['DisplayPort', 'HDMI'],
      },
      sourceClaims: [
        claim('display', '1920 × 1080 at 100 Hz', 'https://www.dell.com/en-us/shop/p2425h-monitor/apd/210-bmgh/monitors-monitor-accessories', 'Dell lists Full HD resolution at 100 Hz.'),
        claim('inputs', 'DisplayPort 1.2 and HDMI inputs', 'https://www.dell.com/en-us/shop/p2425h-monitor/apd/210-bmgh/monitors-monitor-accessories', 'Dell lists DisplayPort 1.2 and HDMI inputs.'),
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
