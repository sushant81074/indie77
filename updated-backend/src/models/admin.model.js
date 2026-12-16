const mongoose = require('mongoose');
const validator = require('validator');

const adminSchema = mongoose.Schema({
    email: {
        type: String,
        unique: true,
        required: [true, 'Please provide email'],
        validate: {
            validator: validator.isEmail,
            message: 'Please provide valid email',
        },
    },
    name: {
        type: String,
        required: [true, 'Please provide name'],
    },
    password: {
        type: String,
        required: [true, 'Please provide password'],
    },
    status: {
        type: Boolean,
        default: false
    },
    delete_status: {
        type: Boolean,
        default: false
    },
    // What this admin may do (core/admin-roles.js). Admins from before roles are owners.
    role: {
        type: String,
        enum: ['owner', 'admin', 'manager', 'agent', 'finance', 'support', 'viewer'],
        default: 'owner'
    },
    // An agent's own code: players who sign up with it (or whom the agent adds)
    // are the agent's players (User.agent). Set when the account becomes an agent.
    agent_code: {
        type: String,
        default: undefined,
    },
    // Commission (services/agent-commission.service.js), a percentage of house profit:
    //   manager: its share of the panel's (client's) share, set by owners and admins;
    //   agent:   its share of its manager's share (of the panel's share without a manager),
    //            set by its manager, owners or admins. null = not set (0).
    share_pct: {
        type: Number,
        min: 0,
        max: 100,
        default: null
    },
    // An agent's manager: its players count towards that manager. Set when a manager adds the
    // agent; owners and admins can move it. Older agents fall back to created_by (if a manager).
    manager: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    // Who added this admin (null for the first owner and the provider's).
    created_by: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    // The stand-in for actions taken from the provider's control panel
    // (core/platform.js). It can never sign in.
    is_platform: {
        type: Boolean,
        default: false
    }
}, { timestamps: true })

adminSchema.index({ agent_code: 1 }, { unique: true, partialFilterExpression: { agent_code: { $type: 'string' } } });

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => `AG${Array.from({ length: 6 }, () => CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length))).join('')}`;

// An agent gets a code the first time it is saved as one (kept if its role changes back and forth).
adminSchema.pre('save', async function () {
    if (this.role !== 'agent' || this.agent_code) return;
    const User = mongoose.model('User');
    let code;
    do code = randomCode();
    while ((await this.constructor.exists({ agent_code: code })) || (await User.exists({ referral_code: code })));
    this.agent_code = code;
});

module.exports = mongoose.model('Admin', adminSchema);
