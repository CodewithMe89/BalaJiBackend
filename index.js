const express = required('express');
const dotenv = required('dotenv');
const cors = required('cors');
const cookieParser = required('cookie-parser');
const connectDB = required('./src/DB/DatabaseConnection.js');

const authRouter = required('./src/Routers/AuthRouter.js');
const ChatBotRoutes = required('./src/Routers/chatRoutes.js');
const { userAuth } = required('./src/Middleware/auth.js');
const Product = required('./src/Models/Product.js');
const Cart = required('./src/Models/Cart');

dotenv.config()

const app = express();
const PORT = process.env.PORT || 3000;

//connected to database
connectDB()
//Allowed origins for httpOnly cookies
const allowedOrigins = [
    'http://localhost:5173',
    process.env.CLIENT_URL,
].filter(Boolean);

app.use(express.json());
app.use(cookieParser());
app.use(
    cors({
        origin: allowedOrigins,
        credentials: true,
        optionsSuccessStatus: 200,
    }))

// Health check route (useful for deployment & recruiters)
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok', service: 'Balaji Cloth Store API'
    });
});

//Mount Auth Router
app.use('/api/auth', authRouter);

app.use('/api/chat',chatRoutes);
// ---Product Routes ---
app.post("/api/product", async (req, res, next) => {
    try {
        const productData = await new Product(req.body).save();
        res.status(201).json({ message: "Data is saved successfully!", productData });
    }
    catch (err) {
        next(err);
    }
});

app.get("/api/product", async (req, res, next) => {
    try {
        const {search,category,page = 1,limit = 12} = req.query;
        const query = {};
        
        if(search){
            query.name={ $regex: search, $options: 'i'}
        }
        if(category && category !== 'all'){
            const categoryList = category
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);

            query.category = {
                $in: categoryList.map((c) => new RegExp(`^${c}$`, 'i'))
            }
            
        }

        const skip = (Number(page) - 1) * Number(limit);
        const [productData,total] = await Promise.all([
            Product.find(query).skip(skip).limit(Number(limit)),
            Product.countDocuments(query),
        ])

        res.status(200).json({ 
            message: "Data fetched Successfully!", 
            productData,
            pagination:{
                total,
                page:Number(page),
                totalPages: Math.ceil(total/Number(limit))
            } })
    }
    catch (err) {
        next(err)
    }
});

app.delete("/api/product/:id", async (req, res, next) => {
    try {
        const deletedProduct = await Product.findByIdAndDelete(req.params.id)
        if (!deletedProduct) {
            return res.status(404).json({ message: "Data is not exist in DB" })
        }
        res.status(200).json({ message: "Data deleted Successfully!", deletedProduct })
    } catch (err) {
        next(err)
    }
})


app.put("/api/product/:id", async (req, res, next) => {
    try {
        const updatedData = await Product.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true
        })
        if (!updatedData) {
            return res.status(404).json({ message: "Product not found in DB" });
        }
        res.status(200).json({ message: "Data updated successfully", updatedData })
    } catch (err) {
        next(err)
    }
});

//---Cart Routes---
app.post("/api/cart", userAuth, async (req, res, next) => {
    try {
        const { productDetails, selectedSize, quantity } = req.body;

        if (!productDetails || !selectedSize || !quantity || quantity < 1) {
            return res.status(400).json({ error: "Invalid cart item data" })
        }

        const existingCartItem = await Cart.findOne({
            productDetails,
            selectedSize,
            user: req.user._id
        });

        if (existingCartItem) {
            existingCartItem.quantity += Number(quantity);
            await existingCartItem.save();
            await existingCartItem.populate('productDetails');
            return res.status(200).json({
                message: "Item quantity updated successfully!",
                newCartItem: existingCartItem
            });
        }

        const newCartItem = await new Cart({
            productDetails,
            selectedSize,
            quantity: Number(quantity),
            user: req.user._id
        }).save()

        await newCartItem.populate('productDetails');

        res.status(201).json({ message: "Item added Successfully!", newCartItem })
    }
    catch (err) {
        next(err)
    }
})

app.get('/api/cart', userAuth, async (req, res, next) => {
    try {
        const cartItem = await Cart.find({ user: req.user._id }).populate('productDetails');
        res.status(200).json({ message: "Cart item fetched Successfully!", cartItem })
    }
    catch (err) {
        next(err)
    }
})

app.delete("/api/cart/:id", userAuth, async (req, res, next) => {
    try {
        const deleteCartItem = await Cart.findOneAndDelete({
            _id: req.params.id,
            user: req.user._id
        })

        if (!deleteCartItem) {
            return res.status(404).json({ err: "Cart item not found" })
        }
        res.status(200).json({ message: "Cart item deleted!", deleteCartItem })
    } catch (err) {
        next(err)
    }
})


app.put("/api/cart/:id", userAuth, async (req, res, next) => {
    try {
        const { action } = req.body;
        const cartItem = await Cart.findOne({ _id: req.params.id, user: req.user._id })

        if (!cartItem) {
            return res.status(404).json({ message: "Cart item doesn't exists" });
        }

        if (action === "increment") {
            cartItem.quantity += 1;
        } else if (action === "decrement") {
            if (cartItem.quantity <= 1) {
                await Cart.findOneAndDelete({_id:req.params.id,user:req.user._id})
                return res.status(200).json({ message: "Cart item removed", deleted: true })
            }
            cartItem.quantity -= 1;
        } else {
            return res.status(400).json({ message: "Invalid action request " })
        }

        await cartItem.save();
        await cartItem.populate('productDetails');
        res.status(200).json({ message: "Cart Item update successfully!", cartItem })

    } catch (err) {
        next(err)
    }
})

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.statusCode || 500).json({
        message: err.message || 'Internal Server Error',
    })
})

app.listen(PORT, () => {
    console.log(`Server is connected successfully on port ${PORT}`);

})

module.exports = app;