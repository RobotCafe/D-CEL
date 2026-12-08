// The D-CEL mark (tilted D cell with a sprout), from media/dcel-logo-set.
// Drawn inline so CSS can recolour it for each header colour and grow the sprout.

export function DcelMark({ className = "dcel-mark", title }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="-10 -6 260 252" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <g transform="rotate(16 120 126)">
        <path className="m-win" d="M88 94H152A9 9 0 0 1 161 103V189A9 9 0 0 1 152 198H88A9 9 0 0 1 79 189V103A9 9 0 0 1 88 94Z" />
        <path className="m-ink" fillRule="evenodd" d="M77 46H163A13 13 0 0 1 176 59V209A13 13 0 0 1 163 222H77A13 13 0 0 1 64 209V59A13 13 0 0 1 77 46ZM88 94H152A9 9 0 0 1 161 103V189A9 9 0 0 1 152 198H88A9 9 0 0 1 79 189V103A9 9 0 0 1 88 94ZM108 206H132V211H108Z" />
        <path className="m-cap" d="M64 82V59A13 13 0 0 1 77 46H163A13 13 0 0 1 176 59V82Z" />
        <path className="m-plus" d="M117.25 53H122.75V61.25H131V66.75H122.75V75H117.25V66.75H109V61.25H117.25Z" />
        <path className="m-ink" d="M103 31H137A5 5 0 0 1 142 36V43A5 5 0 0 1 137 48H103A5 5 0 0 1 98 43V36A5 5 0 0 1 103 31Z" />
        <path className="m-leaf m-stem" d="M118 12H122V33H118Z" />
        <path className="m-leaf m-leaf-l" d="M120 22C107 24 97 17 93 4C107 2 118 9 120 22Z" />
        <path className="m-leaf m-leaf-r" d="M120 18C123 8 134 2 147 4C147 17 136 23 120 18Z" />
        <path className="m-ink" fillRule="evenodd" d="M96 112H120C141 112 153 126 153 144C153 162 141 176 120 176H96ZM111 124V164H120C132 164 139 156 139 144C139 132 132 124 120 124Z" />
      </g>
    </svg>
  );
}
