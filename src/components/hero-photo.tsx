import Image from "next/image";

type HeroPhotoProps = {
  src?: string | null;
  name: string;
};

export function HeroPhoto({ src, name }: HeroPhotoProps) {
  if (!src) {
    return <div className="avatar">{name.slice(0, 1).toUpperCase()}</div>;
  }

  return <Image className="avatar" src={src} alt={name} width={48} height={48} />;
}
