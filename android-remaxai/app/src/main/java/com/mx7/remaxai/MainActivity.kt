package com.mx7.remaxai

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mx7.remaxai.data.AppScreen
import com.mx7.remaxai.ui.RemaxViewModel
import com.mx7.remaxai.ui.components.RemaxDrawerContent
import com.mx7.remaxai.ui.components.RemaxWordmark
import com.mx7.remaxai.ui.screens.ChatScreen
import com.mx7.remaxai.ui.screens.ExploreScreen
import com.mx7.remaxai.ui.screens.SettingsScreen
import com.mx7.remaxai.ui.screens.SubscriptionScreen
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.ui.theme.REMAXaiTheme
import com.mx7.remaxai.ui.theme.SidebarDark
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.parseColor("#0A0C0B")),
            navigationBarStyle = SystemBarStyle.dark(AndroidColor.parseColor("#0A0C0B"))
        )
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        setContent {
            REMAXaiTheme {
                RemaxNativeApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RemaxNativeApp(
    vm: RemaxViewModel = viewModel()
) {
    val state by vm.uiState.collectAsState()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.toastMessage) {
        state.toastMessage?.let { msg ->
            snackbarHostState.showSnackbar(msg)
            vm.consumeToast()
        }
    }

    // Handle back button: close drawer first, otherwise return to Chat from secondary screens
    BackHandler(enabled = drawerState.isOpen || state.currentScreen != AppScreen.CHAT) {
        if (drawerState.isOpen) {
            scope.launch { drawerState.close() }
        } else {
            vm.navigateTo(AppScreen.CHAT)
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            RemaxDrawerContent(
                conversations = state.filteredConversations,
                activeChatId = state.activeChatId,
                currentScreen = state.currentScreen,
                searchQuery = state.searchQuery,
                onSearchChange = vm::updateSearchQuery,
                onNewChat = {
                    vm.startNewChat()
                    scope.launch { drawerState.close() }
                },
                onSelectChat = { id ->
                    vm.selectChat(id)
                    scope.launch { drawerState.close() }
                },
                onRenameChat = vm::renameChat,
                onDeleteChat = vm::deleteChat,
                onNavigate = { screen ->
                    vm.navigateTo(screen)
                    scope.launch { drawerState.close() }
                }
            )
        }
    ) {
        Scaffold(
            modifier = Modifier
                .fillMaxSize()
                .background(Obsidian),
            containerColor = Obsidian,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                Column {
                    CenterAlignedTopAppBar(
                        colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                            containerColor = SidebarDark,
                            titleContentColor = InkLight,
                            navigationIconContentColor = InkLight,
                            actionIconContentColor = NeonGreen
                        ),
                        navigationIcon = {
                            IconButton(onClick = { scope.launch { drawerState.open() } }) {
                                Icon(
                                    imageVector = Icons.Rounded.Menu,
                                    contentDescription = "Open menu"
                                )
                            }
                        },
                        title = {
                            when (state.currentScreen) {
                                AppScreen.CHAT -> {
                                    val active = state.activeConversation
                                    if (active == null) {
                                        RemaxWordmark(iconSize = 24.dp, fontSize = 17.sp)
                                    } else {
                                        Text(
                                            text = active.title,
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                AppScreen.EXPLORE -> Text(
                                    "Explore",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                AppScreen.SETTINGS -> Text(
                                    "Settings",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                AppScreen.SUBSCRIPTION -> Text(
                                    "TURBO PRO",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        },
                        actions = {
                            IconButton(onClick = { vm.startNewChat() }) {
                                Icon(
                                    imageVector = Icons.Rounded.Add,
                                    contentDescription = "New chat",
                                    tint = NeonGreen,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }
                    )
                    HorizontalDivider(color = Hairline)
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                Crossfade(targetState = state.currentScreen, label = "screen") { screen ->
                    when (screen) {
                        AppScreen.CHAT -> ChatScreen(
                            state = state,
                            onSendMessage = vm::sendMessage,
                            onToggleWebSearch = vm::toggleWebSearch,
                            onStopGeneration = vm::stopGeneration,
                            onRegenerate = vm::regenerateResponse,
                            onRetryConnectivity = vm::refreshConnectivity
                        )
                        AppScreen.EXPLORE -> ExploreScreen(
                            onLaunchPrompt = vm::launchExplorePrompt
                        )
                        AppScreen.SETTINGS -> SettingsScreen(
                            state = state,
                            onUpdateModel = vm::updateModel,
                            onUpdateStyle = vm::updateResponseStyle,
                            onUpdateDefaultWebSearch = vm::updateDefaultWebSearch,
                            onSaveProfile = vm::updateProfile,
                            onGetExportJson = vm::getExportJson,
                            onClearAllHistory = vm::clearAllHistory,
                            onOpenSubscription = { vm.navigateTo(AppScreen.SUBSCRIPTION) }
                        )
                        AppScreen.SUBSCRIPTION -> SubscriptionScreen(
                            state = state,
                            onJoinWaitlist = vm::joinWaitlist,
                            onLeaveWaitlist = vm::leaveWaitlist,
                            onBackToChat = { vm.navigateTo(AppScreen.CHAT) }
                        )
                    }
                }
            }
        }
    }
}
