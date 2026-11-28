// components/StatusBar.jsx
export function StatusBar({ dark = false }) {
  const color = dark ? '#FFFFFF' : '#202D28';
  const outline = { outline: `1.7px ${color} solid`, outlineOffset: '-0.85px' };

  return (
    <div style={{ width: 390, height: 44, position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 24, top: 13, color, fontSize: 14, fontFamily: 'Inter', fontWeight: 600, lineHeight: '18.9px' }}>
        9:41
      </div>

      <div style={{ width: 16, height: 16, position: 'absolute', left: 286, top: 14 }}>
        <div style={{ width: 10, height: 10, left: 2, top: 2, position: 'absolute', ...outline }} />
      </div>
      <div style={{ width: 16, height: 16, position: 'absolute', left: 308, top: 14 }}>
        <div style={{ width: 12, height: 10, left: 2, top: 3.33, position: 'absolute', ...outline }} />
      </div>
      <div style={{ width: 21, height: 21, position: 'absolute', left: 333, top: 13 }}>
        <div style={{ width: 16.63, height: 8.75, left: 2.63, top: 6.13, position: 'absolute', ...outline }} />
      </div>

      <div style={{ width: 100, height: 25, left: 145, top: 9, position: 'absolute', background: '#16241D', borderRadius: 16 }} />
    </div>
  );
}
