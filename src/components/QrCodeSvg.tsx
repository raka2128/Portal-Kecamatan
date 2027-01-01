import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeSvg({ value, size = 92, className = '' }: QrCodeSvgProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: size * 2,
      color: {
        dark: '#0F294A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`flex items-center justify-center border border-slate-300 bg-white text-[10px] text-slate-400 ${className}`}
        style={{ width: size, height: size }}
      >
        QR TTE
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt="QR Code Tanda Tangan Elektronik"
      width={size}
      height={size}
      className={`border border-slate-200 bg-white p-0.5 ${className}`}
    />
  );
}
