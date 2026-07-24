/**
 * Compact payment-method badges for the storefront footer — inline SVG
 * brand marks on white chips (no external image dependencies, crisp at
 * any zoom, theme-independent like real payment marks should be).
 */

function Chip({ children, label }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="h-7 w-11 rounded-[5px] bg-white border border-black/10 inline-flex items-center justify-center overflow-hidden shadow-sm"
    >
      {children}
    </span>
  );
}

function VisaBadge() {
  return (
    <Chip label="Visa">
      <svg viewBox="0 0 48 16" className="h-3.5">
        <text
          x="24"
          y="12.5"
          textAnchor="middle"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="14"
          fill="#1A1F71"
          letterSpacing="0.5"
        >
          VISA
        </text>
      </svg>
    </Chip>
  );
}

function MastercardBadge() {
  return (
    <Chip label="Mastercard">
      <svg viewBox="0 0 36 22" className="h-4">
        <circle cx="13" cy="11" r="9" fill="#EB001B" />
        <circle cx="23" cy="11" r="9" fill="#F79E1B" />
        <path d="M18 3.6a9 9 0 0 1 0 14.8 9 9 0 0 1 0-14.8z" fill="#FF5F00" />
      </svg>
    </Chip>
  );
}

function AmexBadge() {
  return (
    <Chip label="American Express">
      <svg viewBox="0 0 44 22" className="h-5">
        <rect width="44" height="22" rx="3" fill="#2E77BC" />
        <text
          x="22"
          y="14.5"
          textAnchor="middle"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontSize="9"
          fill="#fff"
          letterSpacing="0.4"
        >
          AMEX
        </text>
      </svg>
    </Chip>
  );
}

function PayPalBadge() {
  return (
    <Chip label="PayPal">
      <svg viewBox="0 0 52 16" className="h-3.5">
        <text
          x="1"
          y="12.5"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="12"
          fill="#003087"
        >
          Pay
        </text>
        <text
          x="24"
          y="12.5"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="12"
          fill="#009CDE"
        >
          Pal
        </text>
      </svg>
    </Chip>
  );
}

function StripeBadge() {
  return (
    <Chip label="Stripe">
      <svg viewBox="0 0 48 16" className="h-3.5">
        <text
          x="24"
          y="12.5"
          textAnchor="middle"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="700"
          fontSize="12"
          fill="#635BFF"
        >
          stripe
        </text>
      </svg>
    </Chip>
  );
}

// Compact Apple mark + "Pay".
function ApplePayBadge() {
  return (
    <Chip label="Apple Pay">
      <svg viewBox="0 0 46 18" className="h-4">
        <path
          d="M12.6 4.6c.6-.8 1.1-1.9.9-3-1 0-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1.1.1 2.2-.6 2.9-1.4zm.9 1.6c-1.6-.1-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.4 0 1.9.8 3.2.8 1.3 0 2.1-1.2 2.9-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.6-3.9 0-2.4 2-3.6 2.1-3.6-1.1-1.7-2.9-1.8-3.3-1.8z"
          transform="scale(0.62) translate(2 1)"
          fill="#000"
        />
        <text
          x="18"
          y="13.5"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="600"
          fontSize="11"
          fill="#000"
        >
          Pay
        </text>
      </svg>
    </Chip>
  );
}

function GooglePayBadge() {
  return (
    <Chip label="Google Pay">
      <svg viewBox="0 0 46 18" className="h-4">
        <text
          x="3"
          y="13.5"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="700"
          fontSize="12"
          fill="#4285F4"
        >
          G
        </text>
        <text
          x="15"
          y="13.5"
          fontFamily="Helvetica, Arial, sans-serif"
          fontWeight="600"
          fontSize="11"
          fill="#5F6368"
        >
          Pay
        </text>
      </svg>
    </Chip>
  );
}

export function PaymentBadges() {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <ApplePayBadge />
      <GooglePayBadge />
      <VisaBadge />
      <MastercardBadge />
      <AmexBadge />
      <PayPalBadge />
      <StripeBadge />
    </div>
  );
}
