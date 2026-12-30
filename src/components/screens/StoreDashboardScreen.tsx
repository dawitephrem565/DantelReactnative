import { useTheme } from '@/hooks/use-theme';
import { commerceApi, joinTelegram } from '@/lib/commerceApi';
import { supabase } from '@/lib/supabaseClient';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

let auth: any = null;
let firestore: any = null;
if (Platform.OS !== 'web') {
    try { auth = require('@react-native-firebase/auth').default; } catch {}
    try { firestore = require('@react-native-firebase/firestore').default; } catch {}
}

const { width } = Dimensions.get('window');
const COLUMN_WIDTH = (width - 44) / 2;

const CATEGORY_LIST = [
    'Electronics',
    'Fashion',
    'Home & Kitchen',
    'Beauty & Personal Care',
    'Luxury Goods',
    'Books & Stationary',
    'Sport and outdoors',
    'Health and Wellness',
    'Toys and Games',
    'Automotive',
    'Jewelry & Watches',
    'Baby & Kids',
    'Sports & Outdoors ',
    'Jewelry & Watches'


];



interface DashboardProps {
    storeId: string;
    storeIds: string[];
    ownerId: string;
}

export default function StoreDashboardScreen({ storeId, storeIds, ownerId }: DashboardProps) {
    const theme = useTheme() as any;
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [inventoryError, setInventoryError] = useState<string | null>(null);
    const [userName, setUserName] = useState('Seller');
    const [showComingSoon, setShowComingSoon] = useState(false);

    // Operational Form States
    const [isFormSheetVisible, setIsFormSheetVisible] = useState(false);
    const [isCategoryPickerVisible, setIsCategoryPickerVisible] = useState(false);
    const [editingProductId, setEditingProductId] = useState<string | null>(null);
    const [editingStoreId, setEditingStoreId] = useState<string | null>(null);

    // Form inputs based on image_7a71cb.png
    const [prodName, setProdName] = useState('');
    const [prodPrice, setProdPrice] = useState('');
    const [prodStock, setProdStock] = useState('1');
    const [prodCategory, setProdCategory] = useState('');
    const [prodDescr, setProdDescr] = useState('');
    const [prodSku, setProdSku] = useState('');
    const [prodBrand, setProdBrand] = useState('');
    const [prodTags, setProdTags] = useState('');

    const [selectedImages, setSelectedImages] = useState<string[]>([]);
    const [uploadingMedia, setUploadingMedia] = useState(false);
    const [savingProduct, setSavingProduct] = useState(false);

    const fetchStoreInventory = async () => {
        try {
            setLoading(true);
            setInventoryError(null);
            const inventories = await Promise.all(storeIds.map(async (ownedStoreId) => {
                const data = await commerceApi.post<{ products: any[] }>('store/products', {
                    store_id: ownedStoreId,
                });
                return (data.products || []).map((product) => ({
                    ...product,
                    store_id: product.store_id || ownedStoreId,
                }));
            }));
            setProducts(inventories.flat().sort((a, b) =>
                new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
            ));
        } catch (err) {
            const message = err instanceof Error ? err.message : 'inventory_unavailable';
            setInventoryError(message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (storeIds.length > 0) fetchStoreInventory();

        let isMounted = true;
        if (auth && auth().currentUser) {
            firestore().collection('Users').doc(auth().currentUser.uid).get().then((doc: any) => {
                if (doc.exists && isMounted) {
                    setUserName(doc.data().user_name || doc.data().display_name || 'Seller');
                }
            }).catch((err: any) => console.log(err));
        }
        return () => { isMounted = false; };
    }, [storeIds]);

    const handleOpenEditProduct = (product: any) => {
        setEditingProductId(product.id);
        setEditingStoreId(product.store_id || storeId);
        setProdName(product.product_name || '');
        setProdPrice(String(product.product_price || ''));
        setProdStock(String(product.stock_quantity || '1'));
        setProdCategory(product.product_category || '');
        setProdDescr(product.product_descr || '');
        setProdSku(product.sku || '');
        setProdBrand(product.brand || '');
        setProdTags(Array.isArray(product.tags) ? product.tags.join(', ') : product.tags || '');

        if (product.product_image) {
            setSelectedImages([product.product_image]);
        } else {
            setSelectedImages([]);
        }
        setIsFormSheetVisible(true);
    };

    const handleDeleteProductSequence = (product: any) => {
        const confirmAndExecute = async () => {
            try {
                setLoading(true);
                const { error } = await supabase
                    .from('products')
                    .delete()
                    .eq('id', product.id)
                    .eq('store_id', product.store_id || storeId);

                if (error) throw error;
                Alert.alert('Success', 'Product item has been removed successfully.');
                await fetchStoreInventory(); // Await full re-fetch before clearing loading UI state
                setLoading(false);
            } catch (err: any) {
                console.error(err);
                Alert.alert('Error', err.message || 'Error executing record removal query.');
                setLoading(false);
            }
        };

        Alert.alert(
            "Remove Product Listing",
            `Are you sure you want to delete "${product.product_name || 'this item'}" permanently from your storefront catalog?`,
            [
                { text: "Cancel", style: "cancel" },
                { text: "Yes, Delete", style: "destructive", onPress: confirmAndExecute }
            ]
        );
    };

    const handleOpenAddProduct = () => {
        setEditingProductId(null);
        setEditingStoreId(null);
        setProdName('');
        setProdPrice('');
        setProdStock('1');
        setProdCategory('');
        setProdDescr('');
        setProdSku('');
        setProdBrand('');
        setProdTags('');
        setSelectedImages([]);
        setIsFormSheetVisible(true);
    };

    const handlePickImage = async (mode: 'gallery' | 'camera') => {
        if (mode === 'camera') {
            const hasPermissions = await ImagePicker.requestCameraPermissionsAsync();

            if (hasPermissions.status !== 'granted') {
                Alert.alert('Permission Denied', `Access is required to append photos.`);
                return;
            }
        }

        const options: ImagePicker.ImagePickerOptions = {
            mediaTypes: ['images'],
            quality: 0.8,
        };

        const result = mode === 'gallery'
            ? await ImagePicker.launchImageLibraryAsync(options)
            : await ImagePicker.launchCameraAsync(options);

        if (!result.canceled && result.assets?.[0]?.uri) {
            if (selectedImages.length < 6) {
                setSelectedImages([...selectedImages, result.assets[0].uri]);
            } else {
                Alert.alert('Limit Reached', 'You can upload a maximum of 6 images.');
            }
        }
    };

    const handleRemoveImageAtIndex = (index: number) => {
        setSelectedImages(selectedImages.filter((_, i) => i !== index));
    };

    const handleSaveProductPipeline = async () => {
        if (!prodName.trim() || !prodPrice.trim() || !prodCategory || !prodDescr.trim()) {
            Alert.alert('Validation Error', 'Please fill in all the required fields indicated with *.');
            return;
        }

        try {
            setSavingProduct(true);
            let uploadedUrl = selectedImages[0] || '';

            if (selectedImages.length > 0 && !uploadedUrl.startsWith('http')) {
                setUploadingMedia(true);
                const fileExtension = uploadedUrl.split('.').pop() || 'jpg';
                const fileName = `${editingStoreId || storeId}/${Date.now()}.${fileExtension}`;

                let fileData: any;

                try {
                    if (Platform.OS === 'web') {
                        // WEB TARGET: Standard fetch works beautifully here
                        const response = await fetch(uploadedUrl);
                        fileData = await response.blob();
                    } else {
                        // MOBILE TARGETS (iOS/Android): Use the legacy native file system reader
                        const base64Data = await FileSystem.readAsStringAsync(uploadedUrl, {
                            encoding: FileSystem.EncodingType.Base64,
                        });
                        fileData = decode(base64Data);
                    }

                    // Upload to Supabase (works identically on all platforms once fileData is ready)
                    const { data, error } = await supabase.storage
                        .from('product-images')
                        .upload(fileName, fileData, {
                            contentType: `image/${fileExtension}`,
                            upsert: true
                        });

                    if (error) throw error;
                    if (data) {
                        const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(fileName);
                        uploadedUrl = urlData?.publicUrl || '';
                    }
                } catch (uploadError) {
                    throw uploadError;
                } finally {
                    setUploadingMedia(false);
                }
            }

            const priceNum = parseFloat(prodPrice.replace(/[^\d.]/g, '')) || 0;
            const stockNum = parseInt(prodStock, 10) || 0;
            const tagsArray = prodTags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);

            const payload = {
                store_id: editingStoreId || storeId,
                owner_id: ownerId,
                product_name: prodName,
                product_price: priceNum,
                stock_quantity: stockNum,
                product_category: prodCategory,
                product_descr: prodDescr,
                product_image: uploadedUrl,
                sku: prodSku.trim() || `SKU-${Date.now()}`,
                brand: prodBrand.trim() || 'Generic',
                slug: prodName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                // tags: tagsArray
            };

            if (editingProductId) {
                const { error } = await supabase
                    .from('products')
                    .update(payload)
                    .eq('id', editingProductId)
                    .eq('store_id', editingStoreId || storeId);
                if (error) throw error;
            } else {
                const { error } = await supabase.from('products').insert([payload]);
                if (error) throw error;
            }

            setIsFormSheetVisible(false);
            fetchStoreInventory();
        } catch (err: any) {
            console.error(err);
            Alert.alert('Error', err.message || 'Error executing persistent record mapping updates.');
        } finally {
            setUploadingMedia(false);
            setSavingProduct(false);
        }
    };

    const formatPostedDate = (isoString?: string) => {
        if (!isoString) return '';
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getStatusStyleDetails = (status?: string) => {
        switch (status?.toLowerCase()) {
            case 'approved':
                return { label: 'Approved', bg: '#E6FFFA', color: '#0E9F9A' };
            case 'rejected':
                return { label: 'Rejected', bg: '#FFF5F5', color: '#E53E3E' };
            default:
                return { label: 'Pending', bg: '#FED7AA', color: '#B7791F' };
        }
    };

    const isFormIncomplete = !prodName.trim() || !prodPrice.trim() || !prodCategory || !prodDescr.trim();

    return (
        <View style={[styles.mainWrapperFrame, { backgroundColor: '#F8F9FB' }]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollCanvasContainerLayout}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={fetchStoreInventory} tintColor="#155EEF" />
                }
            >
                {/* Profile Header Segment */}
                <View style={styles.topProfileHeaderLayoutBlock}>
                    <View style={styles.headerSalutationTextWrapperColumn}>
                        <Text style={styles.salutationUserHeadlineLabel}>Hello, {userName}</Text>
                        <Text style={styles.salutationUserMottoLabelSub}>Grow your business today</Text>
                    </View>
                    <View style={styles.avatarProfileCircleBadge}>
                        <Text style={styles.avatarInitialsTextValue}>{userName.substring(0, 2).toUpperCase()}</Text>
                    </View>
                </View>

                {/* Quick Actions Board Grid */}
                <Text style={styles.sectionGroupingLabelString}>QUICK ACTIONS</Text>
                <View style={styles.actionGridMatricesLayoutFrame}>
                    <View style={styles.actionGridRowSegment}>
                        <TouchableOpacity style={styles.actionGridCardTouchableItem} onPress={handleOpenAddProduct}>
                            <Feather name="plus-circle" size={24} color="#155EEF" style={styles.cardGraphicIconSpacing} />
                            <Text style={styles.actionCardStringLabelValue}>Add Product</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.actionGridCardTouchableItem} onPress={() => setShowComingSoon(true)}>
                            <MaterialCommunityIcons name="handshake-outline" size={26} color="#155EEF" style={styles.cardGraphicIconSpacing} />
                            <Text style={styles.actionGridCardTextLabel}>Find Partner</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.actionGridRowSegment}>
                        <TouchableOpacity style={styles.actionGridCardTouchableItem} onPress={() => setShowComingSoon(true)}>
                            <Feather name="folder-minus" size={22} color="#155EEF" style={styles.cardGraphicIconSpacing} />
                            <Text style={styles.actionGridCardTextLabel}>Find Gigs</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.actionGridCardTouchableItem} onPress={() => setShowComingSoon(true)}>
                            <Feather name="trending-up" size={22} color="#155EEF" style={styles.cardGraphicIconSpacing} />
                            <Text style={styles.actionGridCardTextLabel}>Analytics</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.actionGridRowSegment}>
                        <TouchableOpacity style={styles.actionGridCardTouchableItem} onPress={async () => {
                            try {
                                const { link } = await joinTelegram();
                                await Linking.openURL(link);
                            } catch (e) {
                                const code = (e as any)?.code || (e as any)?.message || '';
                                Alert.alert('Telegram', code === 'sign_in_required' ? 'Please sign in first.' : 'Could not start Telegram linking. Please try again.');
                            }
                        }}>
                            <MaterialCommunityIcons name="send" size={24} color="#155EEF" style={styles.cardGraphicIconSpacing} />
                            <Text style={styles.actionGridCardTextLabel}>Join Telegram</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Insights Value Panel Strip
                <View style={styles.financialInsightsTrackingStrip}>
                    <View style={styles.insightsTextMetaDetailsGroup}>
                        <Text style={styles.insightsSubTextPeriodLabel}>Sales this month</Text>
                        <Text style={styles.insightsPrimaryFinancialValueText}>Br 12,450.00</Text>
                    </View>
                    <View style={styles.insightsPercentageIndicatorBadgeRow}>
                        <MaterialIcons name="arrow-upward" size={14} color="#A3D7FC" />
                        <Text style={styles.insightsPercentageBadgeStringValue}>12%</Text>
                    </View>
                </View>
 */}
                {/* Products Row Title Header */}
                <View style={styles.recentSectionHeaderActionRow}>
                    <Text style={styles.sectionGroupingLabelString}>STORE INVENTORY</Text>
                    <TouchableOpacity onPress={fetchStoreInventory} activeOpacity={0.7}>
                        <Text style={styles.viewAllShortcutLinkAnchorString}>Refresh</Text>
                    </TouchableOpacity>
                </View>

                {loading && !refreshing ? (
                    <ActivityIndicator size="small" color="#155EEF" style={{ marginTop: 20 }} />
                ) : inventoryError ? (
                    <View style={styles.inventoryErrorContainer}>
                        <Text style={styles.emptyInventoryNoticeFallbackText}>Could not load your products ({inventoryError}).</Text>
                        <TouchableOpacity onPress={fetchStoreInventory} activeOpacity={0.7}>
                            <Text style={styles.viewAllShortcutLinkAnchorString}>Try Again</Text>
                        </TouchableOpacity>
                    </View>
                ) : products.length === 0 ? (
                    <Text style={styles.emptyInventoryNoticeFallbackText}>No products listed in your digital display showcase window yet.</Text>
                ) : (
                    <View style={styles.productsGridContainer}>
                        {products.map((item) => {
                            const statusMeta = getStatusStyleDetails(item.approval_status);
                            return (
                                <View key={item.id} style={styles.productGridCardElement}>
                                    <View style={styles.productCardImageContainer}>
                                        {item.product_image ? (
                                            <Image source={{ uri: item.product_image }} style={styles.productCardImageGraphic} />
                                        ) : (
                                            <View style={styles.productCardFallbackMediaPlaceholder} />
                                        )}

                                        {/* Status Badge overlaying image container */}
                                        <View style={[styles.statusCardOverlayBadge, { backgroundColor: statusMeta.bg }]}>
                                            <Text style={[styles.statusCardOverlayText, { color: statusMeta.color }]}>
                                                {statusMeta.label}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.productCardDetailsMetadataBlock}>
                                        <Text numberOfLines={1} style={styles.productCardPrimaryHeadlineTitleText}>
                                            {item.product_name}
                                        </Text>
                                        <Text style={styles.productCardCategoryLabelText}>
                                            {item.product_category || 'General'}
                                        </Text>
                                        <Text style={styles.productCardPriceLabelText}>
                                            Br {parseFloat(item.product_price || 0).toLocaleString()}
                                        </Text>
                                        <Text style={styles.productCardPostedDateText}>
                                            Posted: {formatPostedDate(item.created_at)}
                                        </Text>
                                    </View>

                                    <View style={styles.productCardActionButtonsContainer}>
                                        <TouchableOpacity
                                            style={[styles.productCardActionButton, styles.editBtnVariant]}
                                            onPress={() => handleOpenEditProduct(item)}
                                            activeOpacity={0.7}
                                        >
                                            <Feather name="edit-3" size={13} color="#155EEF" />
                                            <Text style={[styles.productCardButtonText, { color: '#155EEF' }]}>Edit</Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[styles.productCardActionButton, styles.removeBtnVariant]}
                                            onPress={() => handleDeleteProductSequence(item)}
                                            activeOpacity={0.7}
                                        >
                                            <Feather name="trash-2" size={13} color="#E53E3E" />
                                            <Text style={[styles.productCardButtonText, { color: '#E53E3E' }]}>Remove</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                )}
                <View style={styles.scrollCanvasFooterBottomBlockSpacer} />
            </ScrollView>

            {/* MODAL INPUT CANVAS ALIGNED TO REGULAR IMAGE REFERENCE MOCKUP */}
            <Modal visible={isFormSheetVisible} animationType="slide" presentationStyle="pageSheet">
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={{ flex: 1, backgroundColor: '#FAFAFA' }}
                >
                    {/* Header View Area */}
                    <View style={styles.mockHeaderFrame}>
                        <TouchableOpacity onPress={() => setIsFormSheetVisible(false)} disabled={savingProduct}>
                            <Ionicons name="close" size={24} color="#111" />
                        </TouchableOpacity>
                        <Text style={styles.mockHeaderTitleText}>
                            {editingProductId ? 'Edit Listing' : 'New Listing'}
                        </Text>
                        <TouchableOpacity>
                            <Text style={styles.mockDraftStringText}>Draft</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

                        {/* Section Product Image Headers */}
                        <View style={styles.formContainerInlinePadding}>
                            <View style={styles.imageCounterMatrixRow}>
                                <Text style={styles.mockLabelFieldText}>Product Images</Text>
                                <Text style={styles.imageCounterNumericValueText}>{selectedImages.length} / 6</Text>
                            </View>

                            {/* 3 Slot Horizontal Matrix Grid Layout Frame */}
                            <View style={styles.imageMatrixGridHorizontalFrame}>
                                {[0, 1, 2].map((slotIdx) => {
                                    const imageUri = selectedImages[slotIdx];
                                    return (
                                        <View key={slotIdx} style={styles.imagePreviewSlotCardBox}>
                                            {imageUri ? (
                                                <>
                                                    <Image source={{ uri: imageUri }} style={styles.slotGraphicImageRender} />
                                                    <TouchableOpacity
                                                        style={styles.deleteAbsoluteBadgeButtonIcon}
                                                        onPress={() => handleRemoveImageAtIndex(slotIdx)}
                                                    >
                                                        <Ionicons name="close-circle" size={18} color="#E53E3E" />
                                                    </TouchableOpacity>
                                                </>
                                            ) : slotIdx === selectedImages.length ? (
                                                <View style={styles.emptySlotCentricPromptContainer}>
                                                    <Feather name="camera" size={20} color="#718096" />
                                                    <Text style={styles.slotPromptTextLabelString}>Add</Text>
                                                </View>
                                            ) : (
                                                <Feather name="image" size={20} color="#D1D5DB" />
                                            )}
                                        </View>
                                    );
                                })}
                            </View>

                            {/* Dual Trigger Choice Actions Bar */}
                            <View style={styles.mediaTriggersContainerFlexRow}>
                                <TouchableOpacity style={styles.mediaPickerCallToActionButtonItem} onPress={() => handlePickImage('gallery')}>
                                    <Ionicons name="images-outline" size={18} color="#1E3A8A" />
                                    <Text style={styles.mediaPickerLabelStringText}>Gallery</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.mediaPickerCallToActionButtonItem} onPress={() => handlePickImage('camera')}>
                                    <Ionicons name="camera-outline" size={18} color="#1E3A8A" />
                                    <Text style={styles.mediaPickerLabelStringText}>Camera</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Form Input Boxes Layout Sequences */}
                            <Text style={styles.mockLabelFieldText}>Product Name</Text>
                            <TextInput
                                style={styles.mockInputFieldBoxFrame}
                                value={prodName}
                                onChangeText={setProdName}
                                placeholder="e.g. Nike Air Jordan Retro 1"
                                placeholderTextColor="#718096"
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            <Text style={styles.mockLabelFieldText}>Category Selection</Text>
                            <TouchableOpacity style={styles.mockDropdownFieldSelectionBox} onPress={() => setIsCategoryPickerVisible(true)}>
                                <Text style={{ color: prodCategory ? '#111827' : '#718096', fontSize: 15 }}>
                                    {prodCategory || 'Select a category'}
                                </Text>
                                <Feather name="chevron-down" size={18} color="#718096" />
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', gap: 16 }}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.mockLabelFieldText}>Price (Br)</Text>
                                    <TextInput
                                        style={styles.mockInputFieldBoxFrame}
                                        value={prodPrice}
                                        keyboardType="numeric"
                                        onChangeText={setProdPrice}
                                        placeholder="Br 0.00"
                                        placeholderTextColor="#718096"
                                        {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.mockLabelFieldText}>Initial Stock</Text>
                                    <TextInput
                                        style={styles.mockInputFieldBoxFrame}
                                        value={prodStock}
                                        keyboardType="number-pad"
                                        onChangeText={setProdStock}
                                        placeholder="1"
                                        placeholderTextColor="#718096"
                                        {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                                    />
                                </View>
                            </View>

                            <Text style={styles.mockLabelFieldText}>Description Details</Text>
                            <TextInput
                                style={[styles.mockInputFieldBoxFrame, { height: 120, textAlignVertical: 'top', paddingTop: 12 }]}
                                value={prodDescr}
                                multiline
                                onChangeText={setProdDescr}
                                placeholder="Master Quality&#10;Made In Vietnam&#10;Size - 40 41 42 43 44&#10;Brand new in box. Quick shipping guaranteed."
                                placeholderTextColor="#718096"
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />
                            <Text style={styles.inputFieldHintAnnotationString}>Describe materials, sizing accuracy, and origin.</Text>

                            <Text style={styles.mockLabelFieldText}>SKU</Text>
                            <TextInput
                                style={styles.mockInputFieldBoxFrame}
                                value={prodSku}
                                onChangeText={setProdSku}
                                placeholder="e.g. LUXE-SHOE-001"
                                placeholderTextColor="#718096"
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            <Text style={styles.mockLabelFieldText}>Brand</Text>
                            <TextInput
                                style={styles.mockInputFieldBoxFrame}
                                value={prodBrand}
                                onChangeText={setProdBrand}
                                placeholder="e.g. Premium Wear"
                                placeholderTextColor="#718096"
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            <Text style={styles.mockLabelFieldText}>Tags</Text>
                            <TextInput
                                style={styles.mockInputFieldBoxFrame}
                                value={prodTags}
                                onChangeText={setProdTags}
                                placeholder="e.g. Summer, New Arrival, Footwear"
                                placeholderTextColor="#718096"
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            {savingProduct && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, justifyContent: 'center' }}>
                                    <ActivityIndicator size="small" color="#155EEF" />
                                    <Text style={{ fontSize: 13, color: '#718096' }}>
                                        {uploadingMedia ? 'Syncing image file arrays...' : 'Saving product to inventory maps...'}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </ScrollView>

                    {/* Locked Bottom Bar Core Publish Call to Action Button */}
                    <View style={styles.fixedBottomActionStickyFooter}>
                        <TouchableOpacity
                            style={[styles.primaryPublishSubmissionButtonCallToAction, isFormIncomplete && { backgroundColor: '#A0AEC0' }]}
                            onPress={handleSaveProductPipeline}
                            disabled={savingProduct || isFormIncomplete}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.publishSubmissionButtonLabelValueStringText}>Publish Product Listing</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Interactive Category Selector Overlay Portal Inside the Form Modal */}
                    {isCategoryPickerVisible && (
                        <TouchableOpacity
                            style={[StyleSheet.absoluteFill, styles.modalBackdrop, { zIndex: 100 }]}
                            activeOpacity={1}
                            onPress={() => setIsCategoryPickerVisible(false)}
                        >
                            <SafeAreaView edges={['bottom']} style={[styles.comingSoonSheet, { width: '100%', maxHeight: '70%', padding: 0 }]} onStartShouldSetResponder={() => true} onTouchEnd={(e) => e.stopPropagation()}>
                                <View style={{ width: '100%', alignItems: 'center', paddingTop: 16 }}>
                                    <View style={styles.sheetHandle} />
                                    <Text style={styles.pickerModalHeaderTitleText}>Select Product Category</Text>
                                </View>
                                <FlatList
                                    data={CATEGORY_LIST}
                                    keyExtractor={(item) => item}
                                    style={{ width: '100%', paddingHorizontal: 20 }}
                                    renderItem={({ item }) => (
                                        <TouchableOpacity
                                            style={styles.pickerItemRowTouchableHighlight}
                                            onPress={() => {
                                                setProdCategory(item);
                                                setIsCategoryPickerVisible(false);
                                            }}
                                        >
                                            <Text style={styles.pickerItemLabelStringText}>{item}</Text>
                                        </TouchableOpacity>
                                    )}
                                />
                            </SafeAreaView>
                        </TouchableOpacity>
                    )}
                </KeyboardAvoidingView>
            </Modal>



            {/* Coming Soon Bottom Sheet */}
            <Modal visible={showComingSoon} animationType="slide" transparent>
                <View style={styles.modalBackdrop}>
                    <SafeAreaView edges={['bottom']} style={styles.comingSoonSheet}>
                        <View style={styles.sheetHandle} />
                        <MaterialCommunityIcons name="robot-outline" size={64} color="#155EEF" style={{ alignSelf: 'center', marginBottom: 16 }} />
                        <Text style={styles.comingSoonTitle}>Coming Soon</Text>
                        <Text style={styles.comingSoonMessage}>
                            Dantel will soon help you find the best products in the market with AI sourcing. Stay tuned!
                        </Text>
                        <TouchableOpacity style={styles.updateBtn} onPress={() => {
                            const url = Platform.OS === 'ios'
                                ? 'https://apps.apple.com/us/app/dantel/id6499196586'
                                : 'https://play.google.com/store/apps/details?id=com.filenber.Pulto&hl=en';
                            Linking.openURL(url);
                        }}>
                            <Text style={styles.updateBtnText}>Check Update</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.closeBtn} onPress={() => setShowComingSoon(false)}>
                            <Text style={styles.closeBtnText}>Close</Text>
                        </TouchableOpacity>
                    </SafeAreaView>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    mainWrapperFrame: { flex: 1 },
    scrollCanvasContainerLayout: { paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 16 : 20 },
    topProfileHeaderLayoutBlock: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, marginTop: 10 },
    headerSalutationTextWrapperColumn: { flex: 1 },
    salutationUserHeadlineLabel: { fontSize: 26, fontWeight: '700', color: '#1A202C', letterSpacing: -0.3 },
    salutationUserMottoLabelSub: { fontSize: 14, color: '#718096', marginTop: 4 },
    avatarProfileCircleBadge: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#155EEF', justifyContent: 'center', alignItems: 'center' },
    avatarInitialsTextValue: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    sectionGroupingLabelString: { fontSize: 12, fontWeight: '700', color: '#718096', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 12 },
    actionGridMatricesLayoutFrame: { gap: 12, marginBottom: 24 },
    actionGridRowSegment: { flexDirection: 'row', gap: 12 },
    actionGridCardTouchableItem: { flex: 1, height: 94, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
    cardGraphicIconSpacing: { marginBottom: 6 },
    actionCardStringLabelValue: { fontSize: 13, fontWeight: '700', color: '#155EEF' },
    actionGridCardTextLabel: { fontSize: 13, fontWeight: '600', color: '#1A202C' },
    financialInsightsTrackingStrip: { height: 84, backgroundColor: '#155EEF', borderRadius: 10, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
    insightsTextMetaDetailsGroup: { justifyContent: 'center' },
    insightsSubTextPeriodLabel: { fontSize: 12, color: '#A3D7FC', marginBottom: 4 },
    insightsPrimaryFinancialValueText: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.2 },
    insightsPercentageIndicatorBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    insightsPercentageBadgeStringValue: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
    recentSectionHeaderActionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    viewAllShortcutLinkAnchorString: { fontSize: 13, fontWeight: '600', color: '#155EEF' },
    emptyInventoryNoticeFallbackText: { fontSize: 13, color: '#718096', textAlign: 'center', paddingVertical: 32 },
    inventoryErrorContainer: { alignItems: 'center', gap: 8 },

    productsGridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
    productGridCardElement: { width: COLUMN_WIDTH, backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden', marginBottom: 4, paddingBottom: 10 },
    productCardImageContainer: { width: '100%', height: 120, backgroundColor: '#F7FAFC', position: 'relative' },
    productCardImageGraphic: { width: '100%', height: '100%', resizeMode: 'cover' },
    productCardFallbackMediaPlaceholder: { width: '100%', height: '100%', backgroundColor: '#CBD5E0' },

    /* New Status Badges Overlay Styles */
    statusCardOverlayBadge: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 1 },
    statusCardOverlayText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },

    productCardDetailsMetadataBlock: { padding: 10, flex: 1, justifyContent: 'space-between' },
    productCardPrimaryHeadlineTitleText: { fontSize: 14, fontWeight: '700', color: '#1A202C' },
    productCardCategoryLabelText: { fontSize: 11, color: '#718096', marginTop: 2, marginBottom: 4 },
    productCardPriceLabelText: { fontSize: 14, fontWeight: '700', color: '#155EEF' },
    productCardPostedDateText: { fontSize: 10, color: '#A0AEC0', marginTop: 6, fontWeight: '500' },

    productCardActionButtonsContainer: { flexDirection: 'row', gap: 6, marginHorizontal: 10, marginTop: 8 },
    productCardActionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 32, borderRadius: 6, borderWidth: 1 },
    editBtnVariant: { borderColor: '#AFC6FF', backgroundColor: '#E0EAFF' },
    removeBtnVariant: { borderColor: '#FED7D7', backgroundColor: '#FFF5F5' },
    productCardButtonText: { fontSize: 11, fontWeight: '700' },
    scrollCanvasFooterBottomBlockSpacer: { height: 64 },

    /* STYLING CONFIG CORRESPONDING VERBATIM TO MOCKUP image_7a71cb.png */
    mockHeaderFrame: { height: 56, backgroundColor: '#FAFAFA', borderBottomWidth: 1, borderBottomColor: '#EEEEEE', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
    mockHeaderTitleText: { fontSize: 20, fontWeight: '700', color: '#111111' },
    mockDraftStringText: { fontSize: 14, fontWeight: '500', color: '#02507D' },
    formContainerInlinePadding: { paddingHorizontal: 18, paddingTop: 16 },
    imageCounterMatrixRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    imageCounterNumericValueText: { fontSize: 13, color: '#718096', fontWeight: '500' },
    imageMatrixGridHorizontalFrame: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    imagePreviewSlotCardBox: { flex: 1, height: 100, borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', borderStyle: 'dashed', backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', position: 'relative' },
    slotGraphicImageRender: { width: '100%', height: '100%', resizeMode: 'cover' },
    deleteAbsoluteBadgeButtonIcon: { position: 'absolute', top: 4, right: 4, backgroundColor: '#FFF', borderRadius: 10 },
    emptySlotCentricPromptContainer: { justifyContent: 'center', alignItems: 'center', gap: 4 },
    slotPromptTextLabelString: { fontSize: 11, color: '#718096', fontWeight: '500' },
    mediaTriggersContainerFlexRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
    mediaPickerCallToActionButtonItem: { flex: 1, height: 44, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#F9FAFB', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    mediaPickerLabelStringText: { fontSize: 14, fontWeight: '600', color: '#111827' },
    mockLabelFieldText: { fontSize: 14, fontWeight: '600', color: '#374151', marginTop: 16, marginBottom: 8 },
    mockInputFieldBoxFrame: { height: 48, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 14, fontSize: 15, color: '#111827', backgroundColor: '#FFFFFF' },
    mockDropdownFieldSelectionBox: { height: 48, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF' },
    inputFieldHintAnnotationString: { fontSize: 11, color: '#9CA3AF', marginTop: 4, paddingLeft: 2 },

    fixedBottomActionStickyFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
    primaryPublishSubmissionButtonCallToAction: { height: 48, backgroundColor: '#02507D', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    publishSubmissionButtonLabelValueStringText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },

    pickerBackdropDimBlurBackground: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    pickerContainerCardElement: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
    },
    pickerModalHeaderTitleText: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 14,
        color: '#1E293B',
    },
    pickerItemRowTouchableHighlight: {
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    pickerItemLabelStringText: {
        fontSize: 16,
        color: '#334155',
    },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' },
    comingSoonSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, alignItems: 'center' },
    sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 24 },
    comingSoonTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
    comingSoonMessage: { fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24, lineHeight: 22 },
    updateBtn: { width: '100%', backgroundColor: '#155EEF', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
    updateBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    closeBtn: { width: '100%', backgroundColor: '#F1F5F9', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    closeBtnText: { color: '#0F172A', fontSize: 16, fontWeight: '600' }
});