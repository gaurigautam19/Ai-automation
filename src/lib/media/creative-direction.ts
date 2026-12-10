export function selectCreativeDirection(
  productTitle: string
) {
  const title = productTitle.toLowerCase();

  const lifestyle = [
    {
      style: "PREMIUM_LIFESTYLE",
      scene: "Dreamy pastel blue sculptural clouds, flowing soft cotton fabric, delicate ivory textures and warm natural sunlight",
      rotation: -7
    },
    {
      style: "PREMIUM_LIFESTYLE",
      scene: "Elegant cream and pale blue nursery-inspired editorial setting, knitted fabric, soft architectural shapes and beautiful morning light",
      rotation: 5
    }
  ];

  const dynamic = [
    {
      style: "DYNAMIC_PRODUCT",
      scene: "Deep vibrant blue advertising environment with dramatic crystal clear water splashes, suspended droplets, reflective surfaces and directional commercial lighting",
      rotation: -12
    },
    {
      style: "DYNAMIC_PRODUCT",
      scene: "Translucent turquoise water waves, sparkling droplets, cinematic reflections and striking blue color gradients",
      rotation: 10
    }
  ];

  const cinematic = [
    {
      style: "CINEMATIC_STORYTELLING",
      scene: "Luxury golden sand landscape with sculptural dunes, warm sunset lighting and cinematic atmospheric depth",
      rotation: -6
    },
    {
      style: "CINEMATIC_STORYTELLING",
      scene: "Premium botanical environment with elegant foliage, soft sunlight, natural stone and rich cinematic shadows",
      rotation: 4
    }
  ];

  const beauty = [
    {
      style: "PREMIUM_LIFESTYLE",
      scene: "Luxury rose satin fabric, flowing silk ribbons, champagne reflections and sophisticated fashion editorial lighting",
      rotation: -10
    },
    {
      style: "CINEMATIC_STORYTELLING",
      scene: "Elegant burgundy architecture, warm golden reflections, sculptural forms and dramatic luxury beauty lighting",
      rotation: 8
    }
  ];

  const technology = [
    {
      style: "DYNAMIC_PRODUCT",
      scene: "Futuristic graphite architecture, electric blue light trails, metallic reflections and cinematic depth",
      rotation: -8
    }
  ];

  const pool =
    /aquaphor|baby|diaper/.test(title)
      ? lifestyle
      : /lipstick|makeup|mascara|blush|eyeliner/.test(title)
      ? beauty
      : /cerave|moisturiz|hydrat|lotion|cleanser|shampoo/.test(title)
      ? [...dynamic, ...lifestyle]
      : /sunscreen|sunblock|spf/.test(title)
      ? cinematic
      : /electronic|usb|earphone|charger/.test(title)
      ? technology
      : [...cinematic, ...lifestyle];

  return pool[
    Math.floor(Math.random() * pool.length)
  ];
}
