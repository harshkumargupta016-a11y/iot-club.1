import type { MouseEventHandler } from "react";
import { Link } from "react-router-dom";
import iotLogo from "../../assets/portal/iot_club_logo.webp";
import "./styles/layout-nav.css";

export function PortalLogo({
  logoSrc,
  logoAlt = "IoT Club",
  onClick,
}: {
  logoSrc?: string | null | undefined;
  logoAlt?: string | undefined;
  onClick?: MouseEventHandler<HTMLAnchorElement> | undefined;
}) {
  return (
    <Link
      to="/"
      className="portal-nav__logo-link"
      aria-label="IoT Club Home"
      onClick={onClick}
    >
      <span className="portal-nav__logo-box">
        <img
          src={logoSrc || iotLogo}
          alt={logoAlt}
          className="portal-nav__logo-img"
          draggable={false}
        />
      </span>
    </Link>
  );
}
