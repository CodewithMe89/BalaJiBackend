const mongoose = required('mongoose');
const dotenv = required('dotenv');
dotenv.config();

const connectDB = async () => {
    try{
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Database connected successfully.");
    }catch(err){
        console.error("Database connection failed: ",err.message);
        process.exit(1);
    }
}

module.exports = connectDB;