const express = required('express');
const bcrypt = required('bcrypt');
const jwt = required('jsonwebtoken');
const dotenv = required('dotenv');
const User = required('../Models/UserSchema');
const { validateSignupData } = required('../utilities/dataValidaton.js');
const { userAuth } = required('../Middleware/auth.js');

dotenv.config();

const authRouter = express.Router();

const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

const { maxAge, ...clearCookieOptions } = cookieOptions;

const sanitizeUser = (user) => {
    const obj = user.toObject();
    delete obj.password;
    return obj;
};

// signup route
authRouter.post('/signup', async (req, res) => {
    try {
        const { firstName, lastName, email, password, gender } = req.body;
        const alreadyUser = await User.findOne({ email: email });

        if (alreadyUser) {
            return res.status(409).json({ message: 'User already exists!' });
        }

        validateSignupData(req);

        const passwordHash = await bcrypt.hash(password, 10);

        const newUser = new User({
            firstName,
            lastName,
            email,
            password: passwordHash,
            gender,
        });
        await newUser.save();

        const token = jwt.sign({ id: newUser._id }, process.env.secretKey, {
            expiresIn: '7d',
        });
        res.cookie('token', token, cookieOptions);

        res.status(201).json({
            message: 'User signed up successfully!',
            newUser: sanitizeUser(newUser),
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to signup', err: err.message });
    }
});

// signin route
authRouter.post('/signin', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email: email });

        if (!user) {
            return res.status(401).json({ err: 'User not found!' });
        }

        const isPassword = await bcrypt.compare(password, user.password);

        if (!isPassword) {
            return res
                .status(401)
                .json({ err: 'Email and password are incorrect!' });
        }

        const token = jwt.sign({ id: user._id }, process.env.secretKey, {
            expiresIn: '7d',
        });

        res.cookie('token', token, cookieOptions);

        res.status(200).json({
            message: 'User signed In successfully!',
            user: sanitizeUser(user),
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to SignIn', err: err.message });
    }
});

// logout route
authRouter.post('/logout', (req, res) => {
    res.clearCookie('token', clearCookieOptions);
    res.status(200).json({ message: 'Logout Done Successfully!' });
});

// fetch profile route
authRouter.get('/profile', async (req, res) => {
    try {
        const { token } = req.cookies;
        if (!token) {
            return res.status(401).json({ err: 'User not logged in!' });
        }
        const { id } = jwt.verify(token, process.env.secretKey);
        const profile = await User.findById(id).select('-password');
        if (!profile) {
            return res.status(404).json({ err: 'User not found' });
        }
        res.status(200).json({
            message: 'Profile fetched Successfully!',
            profile,
        });
    } catch (err) {
        res.status(401).json({ err: 'Invalid or expired token' });
    }
});

// profile delete route
authRouter.delete('/profile', userAuth, async (req, res) => {
    try {
        const { _id } = req.user;

        const deleteProfile = await User.findByIdAndDelete(_id);

        if (!deleteProfile) {
            return res
                .status(404)
                .json({ err: 'User not found or already deleted!' });
        }
        res.clearCookie('token', clearCookieOptions);
        res.status(200).json({
            message: 'Profile deleted Successfully!',
            deleteProfile: sanitizeUser(deleteProfile),
        });
    } catch (err) {
        res.status(500).json({ err: 'Failed to delete profile' });
    }
});

// profile update route
authRouter.patch('/profile', userAuth, async (req, res) => {
    try {
        const { _id } = req.user;

        const { firstName, lastName, email, password, gender } = req.body;

        const updatedFields = { firstName, lastName, email, gender };

        if (password && password.trim() !== '') {
            updatedFields.password = await bcrypt.hash(password, 10);
        }

        const updatedProfile = await User.findByIdAndUpdate(_id, updatedFields, {
            new: true,
            runValidators: true,
        });

        if (!updatedProfile) {
            return res.status(404).json({ err: 'User not found!' });
        }
        res.status(200).json({
            message: 'Profile Updated Successfully!',
            updatedProfile: sanitizeUser(updatedProfile),
        });
    } catch (err) {
        res.status(500).json({
            err: 'failed to update profile!',
            error: err.message,
        });
    }
});

module.exports = authRouter;