import React from 'react';

export default function SignatureFooter({
  signatures = [],
  onChange,
  readOnly = false,
  customFontSizes = {},
  selectedFontKeys = [],
  onSelectFontKeys,
}) {
  const handleUpdate = (index, field, value) => {
    if (readOnly || !onChange) return;
    const next = signatures.map((sig, idx) =>
      idx === index ? { ...sig, [field]: value } : sig
    );
    onChange(next);
  };

  const sigSize = customFontSizes?.['part:signature'];
  const isSigSelected = !readOnly && selectedFontKeys.includes('part:signature');
  const sigStyle = sigSize ? { fontSize: `${sigSize}px` } : undefined;

  return (
    <footer
      className={`signature-footer ${readOnly ? 'signature-footer-readonly' : ''} ${isSigSelected ? 'font-part-selected' : ''}`}
      style={sigStyle}
      onClick={() => {
        if (!readOnly && onSelectFontKeys) {
          onSelectFontKeys(['part:signature'], 'ผู้เซ็นรับรองท้ายตาราง');
        }
      }}
      title={readOnly ? undefined : 'คลิกเพื่อปรับขนาดตัวอักษรผู้เซ็นรับรอง'}
    >
      <div className="signature-grid">
        {signatures.map((sig, index) => (
          <div key={index} className="signature-block" style={sigStyle}>
            {/* Row 1: Col 1 = ลงชื่อ | Col 2 = ............ | Col 3 = roleLabel */}
            <span className="sig-prefix">ลงชื่อ</span>
            <span className="sig-dots" aria-hidden="true" />
            {readOnly ? (
              <span className="sig-role">{sig.roleLabel}</span>
            ) : (
              <input
                type="text"
                className="sig-input sig-input-role"
                value={sig.roleLabel}
                size={Math.max(5, (sig.roleLabel || '').length)}
                onChange={(e) => handleUpdate(index, 'roleLabel', e.target.value)}
                aria-label="บทบาทผู้ลงนาม"
              />
            )}

            {/* Row 2: Name dead-center under Col 2 dotted line */}
            <div className="sig-center-under-dots">
              {readOnly ? (
                <span className="sig-name">{sig.name || '\u00A0'}</span>
              ) : (
                <input
                  type="text"
                  className="sig-input sig-input-name"
                  value={sig.name}
                  onChange={(e) => handleUpdate(index, 'name', e.target.value)}
                  placeholder=""
                  aria-label="ชื่อผู้ลงนาม"
                />
              )}
            </div>

            {/* Row 3: Title dead-center under Col 2 dotted line */}
            <div className="sig-center-under-dots">
              {readOnly ? (
                <span className="sig-title">{sig.title || '\u00A0'}</span>
              ) : (
                <input
                  type="text"
                  className="sig-input sig-input-title"
                  value={sig.title}
                  onChange={(e) => handleUpdate(index, 'title', e.target.value)}
                  placeholder=""
                  aria-label="ตำแหน่งผู้ลงนาม"
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </footer>
  );
}
