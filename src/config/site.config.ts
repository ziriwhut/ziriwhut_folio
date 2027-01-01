import type { PortfolioConfig } from "@/types/portfolio";

export const siteConfig: PortfolioConfig = {
  theme: {
    preset: "studio-white",
    radius: "soft",
  },
  meta: {
    title: "ziriwhut. — Acting Portfolio",
    description: "Acting portfolio of ziriwhut : screen and stage credits, photo albums, showreel, and contact details.",
    ogImage: "/images/og.jpg",
  },
  profile: {
    name: "SIRIWAT SOINGAM",
    stageName: "ziriwhut",
    tagline: "based in Bangkok.",
    bio: "ทีที นะครับ ตอนนี้ผมกำลังศึกษาอยู่ที่ \nมหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ\nปัจจุบันทำอาชีพฟรีแลนซ์ถ่ายโฆษณาครับผม",
    avatar: "/images/avatar.jpg",
    stats: {
      height: "172 cm",
      weight: "52 kg",
      languages: ["ไทย", "เหนือ", "English"],
      location: "Bangkok, Thailand",
      availability: "เช็คคิวผ่าน LINE",
    },
  },
  showreel: {
    embedUrl: "https://www.youtube.com/embed/CfuLvn2TSyk",
  },
  credits: [
    {
      id: "credit-1798678040069",
      title: "Muji",
      role: "นักเรียนชาย",
      category: "Ads",
      year: "2026",
      clientOrProduction: "",
      mediaUsage: "All online, Snapshot, OOH",
      watchUrl: "https://youtu.be/W5Nch14qGXc?si=tndDi73kZ1wg4Hdn",
      thumbnail: "/images/credits/1798678040069.png",
    },
    {
      id: "credit-spotify",
      title: "Spotify",
      role: "Main เนิร์ด",
      category: "Ads",
      year: "2026",
      clientOrProduction: "",
      mediaUsage: "TVC, Social",
      watchUrl: "https://www.instagram.com/p/DdQVkGJD14a/",
      thumbnail: "/images/credits/1798677866352.png",
    },
    {
      id: "credit-kfc",
      title: "KFC",
      role: "Main เพื่อนชาย",
      category: "Ads",
      year: "2026",
      clientOrProduction: "",
      mediaUsage: "All online, Social Media, OFH, In-store",
      watchUrl: "https://youtu.be/CfuLvn2TSyk?si=U8tuhK99T5t7HWa9",
      thumbnail: "/images/credits/1798677664138.png",
    },
    {
      id: "credit-vaseline",
      title: "Vaseline",
      role: "รด. ขัดรองเท้า",
      category: "Ads",
      year: "2025",
      clientOrProduction: "",
      mediaUsage: "All Online",
      watchUrl: "https://www.instagram.com/p/DQgAG1Liuu2/",
      thumbnail: "/images/credits/vaseline.png",
    },
    {
      id: "credit-central-midnight-sale",
      title: "Central Midnight Sale",
      role: "น้องชาย",
      category: "Ads",
      year: "2025",
      clientOrProduction: "",
      mediaUsage: "Online and social media, All central's platform",
      watchUrl: "https://www.instagram.com/p/DO-BfSwkrPQ/",
      thumbnail: "/images/credits/central-midnight-sale.png",
    },
  ],
  albums: [
    {
      id: "album-1798679450419",
      title: "2026",
      description: "รวมลุคของปี 2026",
      photos: [
      {
        src: "/images/albums/1798679450419-01.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-04.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-07.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-09.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-11.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-13.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-16.jpg",
        alt: "",
      },
      {
        src: "/images/albums/1798679450419-18.jpg",
        alt: "",
      },
      ],
    },
    {
      id: "album-2",
      title: "2026-2",
      description: "รวมลุคของปี 2026",
      photos: [
      {
        src: "/images/albums/album-2-01.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-2-02.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-2-03.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-2-04.jpg",
        alt: "",
      },
      ],
    },
    {
      id: "album-3",
      title: "2026-3",
      description: "รวมลุคของปี 2026",
      photos: [
      {
        src: "/images/albums/album-3-01.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-3-02.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-3-03.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-3-04.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-3-05.jpg",
        alt: "",
      },
      {
        src: "/images/albums/album-3-06.jpg",
        alt: "",
      },
      ],
    },
  ],
  compCard: {
    template: "classic",
    colorMode: "light",
    slots: [
    {
      source: "avatar",
      crop: { zoom: 1, offsetX: 0, offsetY: 0 },
    },
    {
      source: "/images/albums/album-2-01.jpg",
      crop: { zoom: 1, offsetX: 0, offsetY: 0.03649852636681444 },
    },
    {
      source: "/images/albums/album-3-04.jpg",
      crop: { zoom: 1, offsetX: -0.010101010101010107, offsetY: 0 },
    },
    {
      source: "/images/albums/1798679450419-01.jpg",
      crop: { zoom: 1.52, offsetX: -0.007585007585007582, offsetY: -0.24269675819550968 },
    },
    ],
  },
  contact: {
    email: "ziriwhut.work@gmail.com",
    phone: "+66 81 173 6234",
    line: "teexdffff",
    instagram: "@ziriwhut",
  },
};
