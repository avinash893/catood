import mongoose from "mongoose";

const MemeSchema = new mongoose.Schema(
{
    url:{
        type:String,
        required:true,
    },

    memeId: {
        type: String,
        unique: true,
        sparse: true,
    },

    degradedUrl: {
        type: String,
    },

    caption: {
        type: String,
        required:true,
    },

  ownerId: {
    type: String,
    required: true,
  },

    votes: {
        type:Number,
        default: 0 },
    tags:{

        type:[String],
        default:[],
    },

    CreatedAt:{
        type:Date,
        default:Date.now,
    }, 
}

);


const Meme = mongoose.model("Meme", MemeSchema);

export default Meme;