import Merchandise from "../models/Merchandise.js";

/*
====================================
GET /merchandise/list
====================================
*/
export const listMerchandise = async (req, res) => {
  try {
    const products = await Merchandise.find().sort({ createdAt: -1 });
    res.status(200).json(products);
  } catch (err) {
    console.error("List merchandise error:", err);
    res.status(500).json({ message: "Failed to fetch merchandise" });
  }
};

/*
====================================
POST /merchandise/add  (admin)
====================================
*/
export const addMerchandise = async (req, res) => {
  try {
    const { name, image, price, affiliateLink, category, description, rating } = req.body;

    if (!name || !price || !affiliateLink) {
      return res.status(400).json({ message: "name, price and affiliateLink are required" });
    }

    const newProduct = new Merchandise({
      name,
      image: image || "",
      price,
      affiliateLink,
      category: category || "General",
      description: description || "",
      rating: rating || 4.5,
    });

    await newProduct.save();
    res.status(201).json({ message: "Product added successfully", product: newProduct });
  } catch (err) {
    console.error("Add merchandise error:", err);
    res.status(500).json({ message: "Failed to add product" });
  }
};

/*
====================================
PUT /merchandise/update/:id  (admin)
====================================
*/
export const updateMerchandise = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, image, price, affiliateLink, category, description, rating } = req.body;

    const updated = await Merchandise.findByIdAndUpdate(
      id,
      { name, image, price, affiliateLink, category, description, rating },
      { new: true, runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: "Product not found" });

    res.status(200).json({ message: "Product updated", product: updated });
  } catch (err) {
    console.error("Update merchandise error:", err);
    res.status(500).json({ message: "Failed to update product" });
  }
};

/*
====================================
DELETE /merchandise/delete/:id  (admin)
====================================
*/
export const deleteMerchandise = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Merchandise.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: "Product not found" });
    res.status(200).json({ message: "Product deleted", id });
  } catch (err) {
    console.error("Delete merchandise error:", err);
    res.status(500).json({ message: "Failed to delete product" });
  }
};

/*
====================================
POST /merchandise/seed  (admin)
====================================
*/
export const seedMerchandise = async (req, res) => {
  try {
    const count = await Merchandise.countDocuments();
    if (count > 0) return res.status(200).json({ message: "Database already seeded" });

    const initialProducts = [
      {
        name: "Cat Print Graphic T-Shirt",
        image: "https://images-na.ssl-images-amazon.com/images/I/71oBcOSRpJL._UX569_.jpg",
        price: "₹399",
        affiliateLink: "https://www.amazon.in/s?k=cat+print+t+shirt&tag=catood-21",
        category: "Apparel",
        description: "Soft 100% cotton tee with an adorable cat face print.",
        rating: 4.3,
      },
      {
        name: "Cat Ears Hoodie — Women",
        image: "https://images-na.ssl-images-amazon.com/images/I/61KVSR8DJCL._UY550_.jpg",
        price: "₹799",
        affiliateLink: "https://www.amazon.in/s?k=cat+ears+hoodie+women&tag=catood-21",
        category: "Apparel",
        description: "Cozy hoodie with built-in cat ear hood. Fleece-lined.",
        rating: 4.5,
      },
      {
        name: "Cat Paw Print Socks (Pack of 5)",
        image: "https://images-na.ssl-images-amazon.com/images/I/71yxkMO5s8L._AC_UX569_.jpg",
        price: "₹249",
        affiliateLink: "https://www.amazon.in/s?k=cat+paw+print+socks+pack&tag=catood-21",
        category: "Apparel",
        description: "Cute paw-print patterned ankle socks, soft and breathable.",
        rating: 4.2,
      },
      {
        name: "Cat Coffee Mug — 'I Need Coffee'",
        image: "https://images-na.ssl-images-amazon.com/images/I/71EZXKQKECL._SX522_.jpg",
        price: "₹299",
        affiliateLink: "https://www.amazon.in/s?k=cat+coffee+mug+funny&tag=catood-21",
        category: "Kitchen",
        description: "Ceramic mug with a grumpy cat. Microwave & dishwasher safe.",
        rating: 4.6,
      },
      {
        name: "Cat Shaped Ceramic Bowl Set",
        image: "https://images-na.ssl-images-amazon.com/images/I/612rxG8SxRL._SX522_.jpg",
        price: "₹499",
        affiliateLink: "https://www.amazon.in/s?k=cat+shaped+bowl+ceramic&tag=catood-21",
        category: "Kitchen",
        description: "Set of 2 cat-shaped ceramic bowls. Great for snacks or soup.",
        rating: 4.4,
      },
      {
        name: "Plush Cat Cushion / Pillow",
        image: "https://images-na.ssl-images-amazon.com/images/I/71GpoBnHxJL._SX522_.jpg",
        price: "₹599",
        affiliateLink: "https://www.amazon.in/s?k=cat+plush+cushion+pillow&tag=catood-21",
        category: "Home Decor",
        description: "Super soft plush cat pillow in realistic design.",
        rating: 4.5,
      },
      {
        name: "Cat Night Light — LED Glowing",
        image: "https://images-na.ssl-images-amazon.com/images/I/61pWHe2V3cL._SX522_.jpg",
        price: "₹349",
        affiliateLink: "https://www.amazon.in/s?k=cat+led+night+light+lamp&tag=catood-21",
        category: "Home Decor",
        description: "Cute LED cat lamp with warm glow. USB powered, 7 colour modes.",
        rating: 4.7,
      },
      {
        name: "Cat Wall Sticker Set",
        image: "https://images-na.ssl-images-amazon.com/images/I/71VZ97PqNpL._SX522_.jpg",
        price: "₹199",
        affiliateLink: "https://www.amazon.in/s?k=cat+wall+sticker+decal&tag=catood-21",
        category: "Home Decor",
        description: "Removable cat silhouette stickers, set of 30. Easy peel-and-stick.",
        rating: 4.1,
      },
      {
        name: "Cat Ear RGB Gaming Headphones",
        image: "https://images-na.ssl-images-amazon.com/images/I/61S+j-A6KkL._SX522_.jpg",
        price: "₹1,499",
        affiliateLink: "https://www.amazon.in/s?k=cat+ear+headphones+rgb+gaming&tag=catood-21",
        category: "Electronics",
        description: "Over-ear headphones with glowing RGB cat ears. 40mm drivers.",
        rating: 4.3,
      },
      {
        name: "Cat Paw USB Hub (4 Port)",
        image: "https://images-na.ssl-images-amazon.com/images/I/61d3v0pzNlL._SX522_.jpg",
        price: "₹699",
        affiliateLink: "https://www.amazon.in/s?k=cat+paw+usb+hub&tag=catood-21",
        category: "Electronics",
        description: "4-port USB 3.0 hub shaped like a cat paw. Plug-and-play.",
        rating: 4.5,
      },
      {
        name: "Interactive Cat Feather Wand Toy",
        image: "https://images-na.ssl-images-amazon.com/images/I/71eGEniNJQL._SX522_.jpg",
        price: "₹199",
        affiliateLink: "https://www.amazon.in/s?k=cat+feather+wand+toy+interactive&tag=catood-21",
        category: "Toys & Accessories",
        description: "Telescopic feather wand toy, 1.5m reach.",
        rating: 4.6,
      },
      {
        name: "Cat Laser Pointer Toy",
        image: "https://images-na.ssl-images-amazon.com/images/I/61ue5H7iRRL._SX522_.jpg",
        price: "₹149",
        affiliateLink: "https://www.amazon.in/s?k=cat+laser+pointer+toy&tag=catood-21",
        category: "Toys & Accessories",
        description: "Safe red-dot laser pointer. Battery operated.",
        rating: 4.4,
      },
    ];

    await Merchandise.insertMany(initialProducts);
    res.status(201).json({ message: "Database seeded successfully", count: initialProducts.length });
  } catch (err) {
    console.error("Seed error:", err);
    res.status(500).json({ message: "Seed failed" });
  }
};
