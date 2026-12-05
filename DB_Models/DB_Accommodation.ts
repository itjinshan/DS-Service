import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAccommodation extends Document {
    Name: string;
    NameZh?: string;
    Address: string;
    AddressZh?: string;
    City: Types.ObjectId;
    Latitude: number;
    Longitude: number;
    PriceTier: string;
    Currency?: string;
    Rating: number;
}

const AccommodationSchema = new Schema<IAccommodation>({
    Name: {
        type: String,
        required: true
    },
    // Chinese counterparts, sourced in the same LLM call. Absent on
    // lodgings saved before they existed; consumers fall back to Name/Address.
    NameZh: {
        type: String
    },
    Address: {
        type: String,
        required: true
    },
    AddressZh: {
        type: String
    },
    City: {
        type: Schema.Types.ObjectId,
        ref: "Destination City",
        required: true
    },
    Latitude: {
        type: Number,
        required: true
    },
    Longitude: {
        type: Number,
        required: true
    },
    PriceTier: {
        type: String,
        enum: ["budget", "mid-range", "luxury"],
        required: true
    },
    Currency: {
        type: String
    },
    Rating: {
        type: Number,
        required: true
    }
});

export default mongoose.model<IAccommodation>("Destination Accommodation", AccommodationSchema);
