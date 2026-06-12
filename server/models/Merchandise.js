import mongoose from "mongoose";

const MerchandiseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  price: {
    type: String,
    required: true,
  },
  affiliateLink: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    default: "General",
  },
  rating: {
    type: Number,
    default: 4.5,
  },
  description: {
    type: String,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model("Merchandise", MerchandiseSchema);
