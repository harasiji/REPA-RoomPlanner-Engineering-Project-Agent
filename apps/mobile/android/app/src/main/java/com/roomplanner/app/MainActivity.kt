package com.roomplanner.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text

/**
 * Минимальная точка входа Android-приложения.
 *
 * [ПРЕДЛОЖЕНО] в этом месте будет размещена навигация и подключение к Native Bridge.
 * Сейчас экран не содержит бизнес-логики и не является рабочим функционалом.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface {
                    Text(text = "RoomPlanner — каркас проекта")
                }
            }
        }
    }
}
