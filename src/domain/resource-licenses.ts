export const RESOURCE_LICENSES = [
  {
    id: "MIT",
    name: "MIT License",
    family: "Software",
    description:
      "Use, modify and redistribute, including commercially. Keep the copyright and license notice.",
    url: "https://opensource.org/license/mit"
  },
  {
    id: "Apache-2.0",
    name: "Apache License 2.0",
    family: "Software",
    description:
      "Use, modify and redistribute, including commercially, with a patent grant. Keep required notices and identify changed files.",
    url: "https://www.apache.org/licenses/LICENSE-2.0"
  },
  {
    id: "BSD-2-Clause",
    name: "BSD 2-Clause License",
    family: "Software",
    description:
      "Use, modify and redistribute, including commercially. Retain copyright, conditions and disclaimers in source and binary distributions.",
    url: "https://opensource.org/license/bsd-2-clause"
  },
  {
    id: "BSD-3-Clause",
    name: "BSD 3-Clause License",
    family: "Software",
    description:
      "Use, modify and redistribute, including commercially. Retain notices and disclaimers; do not imply contributor endorsement.",
    url: "https://opensource.org/license/bsd-3-clause"
  },
  {
    id: "GPL-3.0-only",
    name: "GNU GPL v3.0",
    family: "Software",
    description:
      "Use, modify and share, including commercially. When distributing covered software, provide corresponding source under GPL v3 and retain notices.",
    url: "https://www.gnu.org/licenses/gpl-3.0.html"
  },
  {
    id: "CC-BY-4.0",
    name: "Creative Commons Attribution 4.0",
    family: "Creative work",
    description:
      "Share and adapt, including commercially. Give credit, link the license and indicate changes.",
    url: "https://creativecommons.org/licenses/by/4.0/"
  },
  {
    id: "CC-BY-SA-4.0",
    name: "Creative Commons Attribution-ShareAlike 4.0",
    family: "Creative work",
    description:
      "Share and adapt, including commercially. Give credit, indicate changes and share adaptations under the same license.",
    url: "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  {
    id: "CC-BY-ND-4.0",
    name: "Creative Commons Attribution-NoDerivatives 4.0",
    family: "Creative work",
    description:
      "Share unchanged material, including commercially, with credit and a license link. Do not distribute adaptations.",
    url: "https://creativecommons.org/licenses/by-nd/4.0/"
  },
  {
    id: "CC-BY-NC-4.0",
    name: "Creative Commons Attribution-NonCommercial 4.0",
    family: "Creative work",
    description:
      "Share and adapt for noncommercial purposes. Give credit, link the license and indicate changes.",
    url: "https://creativecommons.org/licenses/by-nc/4.0/"
  },
  {
    id: "CC-BY-NC-SA-4.0",
    name: "Creative Commons Attribution-NonCommercial-ShareAlike 4.0",
    family: "Creative work",
    description:
      "Share and adapt noncommercially. Give credit, indicate changes and share adaptations under the same license.",
    url: "https://creativecommons.org/licenses/by-nc-sa/4.0/"
  },
  {
    id: "CC-BY-NC-ND-4.0",
    name: "Creative Commons Attribution-NonCommercial-NoDerivatives 4.0",
    family: "Creative work",
    description:
      "Share unchanged material noncommercially, with credit and a license link. Do not distribute adaptations.",
    url: "https://creativecommons.org/licenses/by-nc-nd/4.0/"
  },
  {
    id: "CC0-1.0",
    name: "CC0 1.0 Universal",
    family: "Creative work",
    description:
      "Copy, modify and share, including commercially, without copyright conditions to the extent permitted by law. Other rights may still apply.",
    url: "https://creativecommons.org/publicdomain/zero/1.0/"
  }
] as const;
export type ResourceLicenseId = (typeof RESOURCE_LICENSES)[number]["id"];
export const resourceLicense = (id?: string) =>
  RESOURCE_LICENSES.find(license => license.id === id);
