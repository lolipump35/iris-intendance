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
  { id: "instagram", label: "Instagram", href: "https://instagram.com/" },
  { id: "facebook", label: "Facebook", href: "https://facebook.com/" },
  { id: "linkedin", label: "LinkedIn", href: "https://linkedin.com/" },
  { id: "whatsapp", label: "WhatsApp", href: "https://wa.me/" },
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
