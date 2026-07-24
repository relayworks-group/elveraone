import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const StoreSettings = sequelize.define(
  'StoreSettings',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false, unique: true },

    store_name: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
    store_tagline: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    store_logo: { type: DataTypes.STRING(1024), allowNull: true, defaultValue: null },
    store_logo_size: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '48px' },
    custom_domain: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    store_address: { type: DataTypes.STRING(512), allowNull: true, defaultValue: null },
    store_phone: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    store_email: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    abn_acn: { type: DataTypes.STRING(32), allowNull: true, defaultValue: null },
    gst_registered: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },

    global_font: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'Roboto' },
    global_heading_color: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '#000000' },
    global_body_color: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '#000000' },

    payment_methods: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    navigation_links: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    footer_text: { type: DataTypes.STRING(512), allowNull: true, defaultValue: null },

    seo_title: { type: DataTypes.STRING(160), allowNull: true, defaultValue: null },
    seo_description: { type: DataTypes.STRING(320), allowNull: true, defaultValue: null },
    og_image_url: { type: DataTypes.STRING(1024), allowNull: true, defaultValue: null },
    integrations: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    alias_domains: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    shipping_zones: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    free_shipping_threshold: { type: DataTypes.DECIMAL(12, 2), allowNull: true, defaultValue: null },
    guest_checkout_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },

    theme: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    announcement: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    storefront_header: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    storefront_footer: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'store_settings',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
      beforeUpsert(values) {
        if (values && !values.id) values.id = generateId();
      },
    },
  },
);

export { StoreSettings };
