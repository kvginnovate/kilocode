package com.mygame.balloons

import com.badlogic.gdx.ApplicationAdapter
import com.badlogic.gdx.Gdx
import com.badlogic.gdx.graphics.GL20
import com.badlogic.gdx.graphics.glutils.ShapeRenderer
import com.badlogic.gdx.graphics.Color
import com.badlogic.gdx.math.Circle
import com.badlogic.gdx.math.Vector2
import com.badlogic.gdx.utils.Array
import com.badlogic.gdx.utils.TimeUtils

class BalloonGame : ApplicationAdapter() {
    private lateinit var shapeRenderer: ShapeRenderer
    private lateinit var balloons: Array<Circle>
    private lateinit var bullets: Array<Bullet>
    private var lastBalloonTime: Long = 0
    private var score: Int = 0

    class Bullet(var position: Vector2, var velocity: Vector2) {
        val radius = 5f
    }

    override fun create() {
        shapeRenderer = ShapeRenderer()
        balloons = Array<Circle>()
        bullets = Array<Bullet>()
        spawnBalloon()
    }

    private fun spawnBalloon() {
        val radius = 20f
        val x = Math.random().toFloat() * (Gdx.graphics.width - 2 * radius) + radius
        val balloon = Circle(x, -radius, radius)
        balloons.add(balloon)
        lastBalloonTime = TimeUtils.nanoTime()
    }

    private fun shoot(targetX: Float, targetY: Float) {
        val startPos = Vector2(Gdx.graphics.width / 2f, 0f)
        val targetPos = Vector2(targetX, targetY)
        val direction = targetPos.sub(startPos).nor()
        val speed = 500f
        val velocity = direction.scl(speed)

        bullets.add(Bullet(startPos, velocity))
    }

    override fun render() {
        Gdx.gl.glClearColor(0.2f, 0.2f, 0.2f, 1f)
        Gdx.gl.glClear(GL20.GL_COLOR_BUFFER_BIT)

        // Spawn balloons every second
        if (TimeUtils.nanoTime() - lastBalloonTime > 1000000000) {
            spawnBalloon()
        }

        // Handle input
        if (Gdx.input.justTouched()) {
            // Mouse Y is inverted in Input
            shoot(Gdx.input.x.toFloat(), Gdx.graphics.height - Gdx.input.y.toFloat())
        }

        shapeRenderer.begin(ShapeRenderer.ShapeType.Filled)

        // Draw Player (Launcher)
        shapeRenderer.color = Color.GREEN
        shapeRenderer.rect(Gdx.graphics.width / 2f - 10f, 0f, 20f, 20f)

        // Update and draw balloons
        shapeRenderer.color = Color.RED
        val iterBalloons = balloons.iterator()
        while (iterBalloons.hasNext()) {
            val balloon = iterBalloons.next()
            balloon.y += 150 * Gdx.graphics.deltaTime
            shapeRenderer.circle(balloon.x, balloon.y, balloon.radius)

            if (balloon.y - balloon.radius > Gdx.graphics.height) {
                iterBalloons.remove()
            }
        }

        // Update and draw bullets
        shapeRenderer.color = Color.YELLOW
        val iterBullets = bullets.iterator()
        while (iterBullets.hasNext()) {
            val bullet = iterBullets.next()
            bullet.position.mulAdd(bullet.velocity, Gdx.graphics.deltaTime)
            shapeRenderer.circle(bullet.position.x, bullet.position.y, bullet.radius)

            // Collision Check
            var hit = false
            for (i in 0 until balloons.size) {
                 val balloon = balloons[i]
                 if (balloon.contains(bullet.position)) {
                     balloons.removeIndex(i)
                     hit = true
                     score++
                     println("Score: $score")
                     break
                 }
            }

            if (hit || bullet.position.y > Gdx.graphics.height || bullet.position.x < 0 || bullet.position.x > Gdx.graphics.width) {
                iterBullets.remove()
            }
        }

        shapeRenderer.end()
    }

    override fun dispose() {
        shapeRenderer.dispose()
    }
}
