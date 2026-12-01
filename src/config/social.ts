export interface SocialLink {
  /**
   * Identifiant du réseau. Icônes prévues : instagram, facebook, linkedin,
   * whatsapp, youtube, tiktok, pinterest, x. Tout autre id affiche une icône générique.
   */
  id: string;
  label: string;
  /** Laisser vide pour masquer le lien tant que l'adresse n'est pas connue. */
  href: string;
}

export const socialLinks: SocialLink[] = [
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/" },
  { id: "tiktok", label: "TikTok", href: "https://www.tiktok.com/" },
  { id: "google", label: "Fiche Google", href: "https://www.google.com/maps" },
];

export function visibleSocialLinks(links: SocialLink[] = socialLinks): SocialLink[] {
  return links.filter((link) => {
    try {
      const url = new URL(link.href);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  });
}
