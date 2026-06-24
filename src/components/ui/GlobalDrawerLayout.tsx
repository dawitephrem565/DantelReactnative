import { useAuth } from '@/context/AuthContext';
import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = SCREEN_WIDTH * 0.82 > 340 ? 340 : SCREEN_WIDTH * 0.82;

// --- UTILITY VECTOR GRAPHICS ---
const CloseIcon = () => (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path d="M18 6L6 18M6 6l12 12" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
);

const ChevronRight = () => (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
        <Path d="M9 5l7 7-7 7" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
);

const DrawerMenuIcon = ({ name }: { name: string }) => {
    return (
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            {(() => {
                switch (name) {
                    case 'order':
                        return <Path d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'services':
                        return <Path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'challenges':
                        return <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" stroke="#0c1b3a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'gigs':
                        return <Path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'affiliate':
                        return <Path d="M18 8a3 3 0 100-6 3 3 0 000 6zm-12 12a3 3 0 100-6 3 3 0 000 6zm12 0a3 3 0 100-6 3 3 0 000 6zM6 15l6-3.5M12 11.5l6 3.5" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'transactions':
                        return <Path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9h6m-6-4h6" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    case 'settings':
                        return (
                            <>
                                <Path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
                                <Path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </>
                        );
                    case 'help':
                        return (
                            <>
                                <Path d="M12 22c5.523 0 10-4.577 10-10S17.523 2 12 2 2 6.577 2 12s4.523 10 10 10z" stroke="#475569" strokeWidth="2" />
                                <Path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </>
                        );
                    case 'signout':
                        return <Path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
                    default:
                        return null;
                }
            })()}
        </Svg>
    );
};

interface GlobalDrawerLayoutProps {
    children: React.ReactNode;
    isOpen: boolean;
    onClose: () => void;
    onActionSelect?: (routeKey: string) => void;
}

export default function GlobalDrawerLayout({
    children,
    isOpen,
    onClose,
    onActionSelect
}: GlobalDrawerLayoutProps) {
    const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;

    // 1. Consume your custom authentication data layer cleanly at the component surface level
    const authContext = useAuth();

    // Note: If your context returns an object key other than 'user' (e.g. 'currentUser' or 'authUser'), 
    // update this pointer mapping variable directly to match your context schema.
    const user = authContext && 'user' in authContext ? (authContext as any).user : null;

    // --- LIVE USER VIEW DATA STATE ---
    const [userData, setUserData] = useState({
        displayName: 'Guest User',
        email: ''
    });

    // 2. Drive layouts reactively directly from the context variable changes
    useEffect(() => {
        if (user) {
            let resolvedName = user.displayName;
            let resolvedEmail = user.email;

            if (!resolvedName && user.email) {
                resolvedName = user.email.split('@')[0];
            }

            setUserData({
                displayName: resolvedName || 'Active User',
                email: resolvedEmail || 'No Email Linked'
            });
        } else {
            setUserData({
                displayName: 'Guest User',
                email: 'Not Logged In'
            });
        }
    }, [user]);

    useEffect(() => {
        if (isOpen) {
            Animated.parallel([
                Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
                Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true })
            ]).start();
        } else {
            Animated.parallel([
                Animated.timing(slideAnim, { toValue: -DRAWER_WIDTH, duration: 200, useNativeDriver: true }),
                Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true })
            ]).start();
        }
    }, [isOpen]);

    const handleItemPress = (key: string) => {
        onClose();
        if (onActionSelect) onActionSelect(key);
    };

    const getInitials = (fullName: string) => {
        if (!fullName || fullName === 'Guest User') return 'GU';

        const nameParts = fullName.trim().split(/\s+/);
        if (nameParts.length === 0 || !nameParts[0]) return 'US';

        const firstLetter = nameParts[0][0] || '';
        const lastLetter = nameParts.length > 1 ? nameParts[nameParts.length - 1][0] : '';

        return (firstLetter + lastLetter).toUpperCase().slice(0, 2) || 'US';
    };

    const avatarInitials = getInitials(userData.displayName);

    return (
        <View style={styles.baseContainerLayer}>
            {children}

            <Modal transparent visible={isOpen} animationType="none" onRequestClose={onClose}>
                <View style={styles.overlayFrameContainer}>
                    <TouchableWithoutFeedback onPress={onClose}>
                        <Animated.View style={[styles.backdropBackground, { opacity: fadeAnim }]} />
                    </TouchableWithoutFeedback>

                    <Animated.View style={[styles.drawerSurface, { transform: [{ translateX: slideAnim }] }]}>

                        {/* TOP PROFILE HEADER BLOCK */}
                        <View style={styles.topProfileHeaderBlock}>
                            <SafeAreaView edges={['top']}>
                                <View style={styles.headerActionRow}>
                                    <View style={styles.avatarCircleFrame}>
                                        <Text style={styles.avatarInitialsText}>{avatarInitials}</Text>
                                    </View>
                                    <TouchableOpacity style={styles.closeTappableTrigger} onPress={onClose} activeOpacity={0.7}>
                                        <CloseIcon />
                                    </TouchableOpacity>
                                </View>
                                <Text style={styles.profileUserNameText} numberOfLines={1}>{userData.displayName}</Text>
                                <Text style={styles.profileUserEmailText} numberOfLines={1}>{userData.email}</Text>
                            </SafeAreaView>
                        </View>

                        {/* ACTION ITEMS BODY */}
                        <ScrollView style={styles.drawerScrollViewBody} showsVerticalScrollIndicator={false}>
                            <View style={styles.drawerActionsContentBody}>
                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('request_order')}>
                                    <DrawerMenuIcon name="order" />
                                    <Text style={styles.actionRowLabelText}>Request Order</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('find_services')}>
                                    <DrawerMenuIcon name="services" />
                                    <Text style={styles.actionRowLabelText}>Find Services</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.actionRowLineItem, styles.highlightedCardBlockRow]} onPress={() => handleItemPress('challenges')}>
                                    <DrawerMenuIcon name="challenges" />
                                    <Text style={[styles.actionRowLabelText, styles.highlightedLabelTextWeight]}>Challenges</Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('find_gig')}>
                                    <DrawerMenuIcon name="gigs" />
                                    <Text style={styles.actionRowLabelText}>Find Gig</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('my_affiliate')}>
                                    <DrawerMenuIcon name="affiliate" />
                                    <Text style={styles.actionRowLabelText}>My Affiliate Links</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('transactions')}>
                                    <DrawerMenuIcon name="transactions" />
                                    <Text style={styles.actionRowLabelText}>Transactions</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <View style={styles.horizontalDividerLineBreak} />

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('settings')}>
                                    <DrawerMenuIcon name="settings" />
                                    <Text style={styles.actionRowLabelText}>Settings</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.actionRowLineItem} onPress={() => handleItemPress('help_support')}>
                                    <DrawerMenuIcon name="help" />
                                    <Text style={styles.actionRowLabelText}>Help & Support</Text>
                                    <ChevronRight />
                                </TouchableOpacity>

                                {/* PREMIUM PRO UPSELL BANNER CARD */}
                                <View style={styles.proPremiumUpsellBannerCard}>
                                    <Text style={styles.proBadgeTagLabel}>Pro Member</Text>
                                    <Text style={styles.proCardHeadingTitleText}>Unlock Exclusive Gigs</Text>
                                    <Text style={styles.proCardBodyDescriptorText}>Get 20% more visibility on your profile</Text>

                                    <TouchableOpacity style={styles.upgradeInteractiveButtonTrigger} activeOpacity={0.9} onPress={() => handleItemPress('upgrade_pro')}>
                                        <Text style={styles.upgradeButtonLabelTextText}>Upgrade Now</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </ScrollView>

                        {/* BASE BOTTOM STICKY FOOTER CELL */}
                        <SafeAreaView edges={['bottom']} style={styles.drawerBottomFooterStickyCell}>
                            <TouchableOpacity style={styles.signoutActionLineButton} activeOpacity={0.8} onPress={() => handleItemPress('sign_out')}>
                                <DrawerMenuIcon name="signout" />
                                <Text style={styles.signoutButtonLabelText}>Sign Out</Text>
                            </TouchableOpacity>
                        </SafeAreaView>

                    </Animated.View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    baseContainerLayer: { flex: 1 },
    overlayFrameContainer: { flex: 1, flexDirection: 'row' },
    backdropBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(10, 13, 20, 0.55)'
    },
    drawerSurface: {
        width: DRAWER_WIDTH,
        height: '100%',
        backgroundColor: '#ffffff',
        shadowColor: '#000',
        shadowOffset: { width: 4, height: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
        elevation: 16
    },
    topProfileHeaderBlock: {
        backgroundColor: '#0c1b3a',
        paddingHorizontal: 24,
        paddingTop: 24,
        paddingBottom: 28
    },
    headerActionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20
    },
    avatarCircleFrame: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: '#ffffff',
        justifyContent: 'center',
        alignItems: 'center'
    },
    avatarInitialsText: {
        color: '#0c1b3a',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5
    },
    closeTappableTrigger: {
        width: 36,
        height: 36,
        justifyContent: 'center',
        alignItems: 'flex-end'
    },
    profileUserNameText: {
        color: '#ffffff',
        fontSize: 24,
        fontWeight: '800',
        marginBottom: 4
    },
    profileUserEmailText: {
        color: 'rgba(255, 255, 255, 0.65)',
        fontSize: 13,
        fontWeight: '500'
    },
    drawerScrollViewBody: { flex: 1 },
    drawerActionsContentBody: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 },
    actionRowLineItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderRadius: 12,
        marginBottom: 4
    },
    actionRowLabelText: {
        flex: 1,
        fontSize: 14,
        fontWeight: '600',
        color: '#334155',
        marginLeft: 14
    },
    highlightedCardBlockRow: { backgroundColor: '#F1F5F9' },
    highlightedLabelTextWeight: { color: '#0c1b3a', fontWeight: '700' },
    horizontalDividerLineBreak: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 12,
        marginHorizontal: 12
    },
    proPremiumUpsellBannerCard: {
        backgroundColor: '#E28766',
        borderRadius: 16,
        padding: 18,
        marginTop: 16
    },
    proBadgeTagLabel: {
        fontSize: 10,
        fontWeight: '800',
        color: '#0c1b3a',
        textTransform: 'uppercase',
        letterSpacing: 0.5
    },
    proCardHeadingTitleText: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0c1b3a',
        marginTop: 4,
        marginBottom: 2
    },
    proCardBodyDescriptorText: {
        fontSize: 12,
        color: '#0c1b3a',
        opacity: 0.8,
        lineHeight: 16,
        marginBottom: 12
    },
    upgradeInteractiveButtonTrigger: {
        height: 44,
        borderRadius: 10,
        backgroundColor: '#0c1b3a',
        justifyContent: 'center',
        alignItems: 'center'
    },
    upgradeButtonLabelTextText: {
        color: '#ffffff',
        fontSize: 13,
        fontWeight: '700'
    },
    drawerBottomFooterStickyCell: {
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        paddingHorizontal: 16,
        paddingVertical: 14
    },
    signoutActionLineButton: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10
    },
    signoutButtonLabelText: {
        color: '#DC2626',
        fontSize: 14,
        fontWeight: '700'
    }
});