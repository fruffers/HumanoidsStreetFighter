/** The game's title lockup. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={`logo ${small ? 'logo-small' : ''}`}>
      <div className="logo-brand">AUTODISCOVERY</div>
      <div className="logo-title">
        <span className="logo-word w1">HUMANOIDS</span>
        <span className="logo-word w2">SMASH DOWN!</span>
      </div>
    </div>
  );
}
