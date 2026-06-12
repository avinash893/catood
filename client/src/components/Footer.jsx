import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";

export default function Footer({ isClassic }) {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer__inner">
        {/* Brand */}
        <div className="footer__brand">
          <Link to="/" className="footer__logo">{isClassic ? "Aura 👑" : "Catood 🐾"}</Link>
          <p>{isClassic ? "The ultimate place for aura and style battles." : "The purrfect place for cat lovers."}</p>
        </div>

        {/* Links */}
        <nav className="footer__nav" aria-label="Footer navigation">
          <div className="footer__col">
            <h4>Explore</h4>
            <Link to="/">Video Chat</Link>
            <Link to="/memes">Memes</Link>
            <Link to="/gifs">GIFs</Link>
            <Link to="/merchandise">Shop 🛍️</Link>
          </div>
          <div className="footer__col">
            <h4>Connect</h4>
            <a href="https://instagram.com/catood" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href="mailto:catood@gmail.com">Email Us</a>
            <a href="#faq">FAQ</a>
            <a href="#report">Report an Issue</a>
          </div>
        </nav>
      </div>

      {/* Affiliate Disclosure — required by Amazon Associates */}
      <div className="footer__disclosure">
        <p>
          <strong>Affiliate Disclosure:</strong> {isClassic ? "Aura" : "Catood"} is a participant in the Amazon Associates
          Program, an affiliate advertising program designed to provide a means for sites to earn
          advertising fees by advertising and linking to Amazon.in.
        </p>
      </div>

      <div className="footer__bottom">
        <p>© {year} {isClassic ? "Aura" : "Catood"}. All rights reserved.</p>
      </div>
    </footer>
  );
}
